# MungilEngine Headless Adapter Contract

**Status:** QEngine-owned design contract; no upstream code is imported or executed.
**Target:** existing QEngine Express generation orchestration.
**Version:** qengine.mungil-adapter/v1.
**UI:** none. This contract must not create or require any new UI surface.

## 1. Boundary and ownership

QEngine remains the sole owner of the user prompt, user-visible workflow, generation execution, playable HTML artifact, preview, refinement and export. The adapter is an optional planning capability invoked by the existing server workflow before the current generator. It must not become a second product, provider router, asset registry, game runtime or generator.

The first supported capability set is deliberately narrow:

- concept_analysis: structured intent/provenance hints.
- adaptive_plan: bounded web-target gameplay/platform/performance proposal.
- production_task_graph: planning metadata only; no provider dispatch or asset execution.

The adapter must not return executable code, HTML, scripts, arbitrary URLs, provider credentials, binary assets or instructions that can grant tools/permissions. It cannot override an explicit user target or policy.

## 2. Request envelope

~~~ts
type MungilCapability =
  | 'concept_analysis'
  | 'adaptive_plan'
  | 'production_task_graph';

interface MungilAdapterRequestV1 {
  schemaVersion: 'qengine.mungil-adapter/v1';
  requestId: string;
  capability: MungilCapability;
  prompt: string;
  locale?: string;
  target: 'browser';
  dimensionPreference?: '2D' | '2.5D';
  constraints: {
    maxDurationMs: number;
    maxNodes?: number;
    maxOutputBytes: number;
  };
}
~~~

The request is created by the server from already validated QEngine input. Do not accept adapter name, module path, provider, model, URL, timeout, node limit or output limit directly from the browser. Preserve the original prompt verbatim; do not silently truncate it to satisfy an upstream limit. If the capability's own validated input ceiling is exceeded, mark that capability unavailable for this request and continue through QEngine's existing generation path.

## 3. Response envelope

~~~ts
type MungilCapabilityStatus =
  | 'completed'
  | 'partial'
  | 'unsupported'
  | 'rejected'
  | 'failed';

interface MungilAdapterResponseV1 {
  schemaVersion: 'qengine.mungil-adapter/v1';
  requestId: string;
  capability: MungilCapability;
  status: MungilCapabilityStatus;
  provenance: {
    promptChecksum: string;
    analyzerVersion?: string;
    plannerVersion?: string;
    compilerVersion?: string;
  };
  plan?: {
    selectedDimension: '2D' | '2.5D';
    gameplayMode?: string;
    platform: 'browser';
    assumptions: string[];
    warnings: string[];
  };
  taskGraph?: {
    nodes: Array<{
      id: string;
      kind: 'gameplay' | 'sprite' | 'audio' | 'animation' | 'vfx' | 'model';
      dependsOn: string[];
      required: boolean;
    }>;
  };
  diagnostics: Array<{
    code: string;
    severity: 'info' | 'warning' | 'error';
    message: string;
  }>;
}
~~~

The envelope is an adapter boundary, not a replacement for GameSpec, EngineGenerationRequest, UnifiedAssetContract or QEngine's generation schemas. The initial slice intentionally excludes asset bytes and asset binding. Validate exact keys, enum values, string/array lengths, unique node IDs, dependency references, acyclic graph structure, node count, encoded response bytes and requestId correlation before consuming a response. Reject unknown schema versions and unknown fields.

## 4. Capability and target policy

- The browser target is fixed by QEngine's validated request; adapter output cannot change it.
- Only 2D/2.5D planning is eligible in the first slice. A 3D request must remain on QEngine's current supported path or be reported unsupported; never imply that a 3D graph is playable.
- A planning task is not an executed task. Do not report an asset as generated, imported, validated or playable because it appears in a task graph.
- Only capabilities explicitly enabled by server configuration and backed by exact-version tests may run.
- If the adapter is absent, incompatible, disabled or fails validation, QEngine's existing generation flow continues unchanged.

## 5. Reliability and resource controls

- Server-owned timeout and output-size ceiling; abort work on timeout or client disconnect when the implementation supports cancellation.
- Bounded graph nodes, dependencies, diagnostics and total serialized bytes.
- No unbounded retries. Planning failure is non-fatal and falls back to the existing QEngine generator; transient retry, if later enabled, must be capped and included in the total deadline.
- Do not log raw prompts, credentials, provider payloads or user content by default. Log request ID, capability, version, elapsed time, status and bounded error code only.
- The adapter must be deterministic for the same prompt/options/version where its upstream capability promises determinism; include a prompt checksum and version provenance.

## 6. Security

- The adapter is server-side only. Never expose upstream module paths, filesystem access, arbitrary imports, secrets or internal network access to the browser.
- Treat all adapter output as untrusted data. It cannot select providers, enable tools, change safety policy, fetch URLs, execute code or write into user projects.
- Validate before use; fail closed for malformed output and fail open to QEngine's existing generator for adapter availability failures.
- Do not weaken existing QEngine authentication/origin controls, request-size limits, rate limits, HTML validation or output sandboxing.
- No dynamic remote code loading, runtime eval, remote plugin execution or arbitrary URL fetch is permitted.

## 7. Fallback semantics

| Condition | Required behavior |
|---|---|
| Adapter disabled/not configured | Skip adapter; run current QEngine path. |
| Unsupported target/capability | Record bounded diagnostic; run current QEngine path. |
| Timeout, disconnect, upstream unavailable | Abort bounded work; preserve current QEngine path where request lifecycle permits. |
| Invalid schema, graph cycle, size overflow or requestId mismatch | Reject adapter result; do not consume any part of it; run current QEngine path. |
| Valid planning result | Pass only normalized planning hints into the existing prompt composition path; QEngine remains responsible for generation and HTML acceptance. |

Fallback must not silently alter the prompt, target, user-selected options or provider cost policy. The existing QEngine path remains the source of truth for final user-visible success/failure.

## 8. Release gates before implementation

1. Written confirmation of license/permission to use MungilEngine source and dependencies. The inspected upstream main root did not expose a LICENSE/LICENSE.md/COPYING file; no source/assets/binaries may be copied before this gate passes.
2. Exact source and test review of the selected upstream capability, including all transitive imports and platform assumptions.
3. Implement QEngine-owned TypeScript types and pure validators with malformed-input, size, cycle, timeout, fallback and prompt-preservation tests.
4. Add a server-only adapter behind a disabled-by-default feature flag. Do not change React components or existing route response shape.
5. Verify current QEngine build/lint/E2E and desktop/mobile visual regression. Verify adapter-on, adapter-off and adapter-failure paths.
6. Only then consider a narrowly scoped upstream runtime dependency or vendored source, with license notices and dependency/security review.

**Current decision:** design accepted as a safe boundary; runtime implementation remains blocked by rights clearance and exact upstream source/test review.


## Runtime implementation note — 13 December 2026

QEngine now contains an independently authored implementation of the first bounded planning slice at `server/mungilPlanningAdapter.ts`. It implements deterministic signal extraction, explicit ambiguity reporting, prompt fingerprinting, prompt bounds and a bounded advisory text output. It is invoked only for browser generation when `QENGINE_MUNGIL_PLANNING_ENABLED=true`; the flag is disabled by default. Godot requests and all requests with the flag absent retain the previous generation path.

The helper does not import or vendor MungilEngine source. It is not an upstream runtime adapter and does not execute production tasks, call providers, generate assets, or validate playable output. QEngine continues to own all generation and artifact acceptance. The focused test suite is registered in `package.json` and the QEngine validation workflow; exact-head CI and runtime regression evidence are pending.
