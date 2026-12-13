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
- Planning hints are eligible only when the prompt explicitly identifies exactly one 2D dimension. QEngine's canonical browser generation pipeline currently distinguishes 2D and 3D, but has no separate 2.5D execution mode; explicit 2.5D, 3D, unspecified or conflicting dimension markers therefore return no hints.
- This eligibility gate is intentionally conservative: it does not reinterpret the user's target, infer a missing dimension, or claim support for Mungil's broader 2.5D/3D runtime capabilities.
- A planning task is not an executed task. Do not report an asset as generated, imported, validated or playable because it appears in a task graph.
- Only capabilities explicitly enabled by server configuration and backed by exact-version tests may run.
- If the adapter is absent, incompatible, disabled or fails validation, QEngine's existing generation flow continues unchanged.

## 5. Reliability and resource controls

- Server-owned timeout and output-size ceiling; abort work on timeout or client disconnect when the implementation supports cancellation.
- Bounded graph nodes, dependencies, diagnostics and total serialized bytes.
- The planning helper makes no provider/network calls and does not retry. The existing generation workflow permits at most two retries for transient generation failures (1.5 s and 3 s backoff); non-transient failures are not retried. Backoff is abort-aware and included in the 180-second pipeline deadline.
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

**Current decision:** the safe boundary is implemented as an independently authored, opt-in QEngine planning helper. Importing, vendoring, or executing upstream MungilEngine code remains blocked until rights/provenance and exact source/test review are satisfied. This PR does not claim full MungilEngine runtime integration.


## Runtime implementation and verification note — 13 December 2026

QEngine contains an independently authored implementation at `server/mungilPlanningAdapter.ts`. It normalizes Unicode/whitespace, extracts a deliberately small set of genre/mechanic signals, reports explicit constraint conflicts, and fingerprints the original prompt with SHA-256. Its hints are advisory, limited to 2,400 characters and are never treated as task execution, generated assets or playable output.

The integration is opt-in through `QENGINE_MUNGIL_PLANNING_ENABLED=true` and remains disabled by default. It runs only for browser requests with one explicit 2D dimension. QEngine currently has no separate 2.5D generation mode, so 2.5D, 3D, unspecified/conflicting dimensions, Godot requests, disabled configuration and malformed input receive no planning hints and continue through QEngine's existing generation path.

The adapter does not import or vendor MungilEngine source. It does not execute production tasks, call generation providers, generate assets, or validate playable output. QEngine continues to own generation, HTML acceptance, preview, refinement and export.

Request lifecycle hardening was added in `server/requestLifecycle.ts` and `server.ts`:
- A pipeline deadline bounds the generation workflow to 180 seconds.
- Each streamed generation attempt has a 75-second deadline; timeout aborts the SDK's client-side stream.
- Client response disconnects propagate cancellation through generation, optional web research, and Godot embedding calls.
- Retry backoff is abort-aware; no subsequent retry starts after the request has been cancelled.
- The retry schedule remains bounded to two retries (1.5 seconds and 3 seconds) for transient failures only.
- Node tests cover eligible/ineligible dimensions, feature-flag and Godot bypass, malformed-input fallback, transient/non-transient retries, cancellation during backoff and deadline normalization.

The Google Gen AI SDK documents `abortSignal` on generation and embedding configs as client-side cancellation. It does not guarantee that provider-side processing or billing stops after a client abort. This limitation remains explicit; request cancellation primarily releases local HTTP/stream resources and prevents further local retry work.

No QEngine UI, CSS, navigation, route response schema, dependency version or lockfile changes were made. No upstream source/assets/binaries were copied. CI must pass on the final PR head; no deployment or production-readiness claim is made here.
