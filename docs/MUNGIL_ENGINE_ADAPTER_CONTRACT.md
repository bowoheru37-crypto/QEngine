# MungilEngine Headless Adapter Contract

**Status:** QEngine-owned server contract; one user-authored MungilEngine concept-analysis module has been adapted for QEngine. No upstream runtime/compiler/provider or assets are imported or executed.
**Target:** existing QEngine Express generation orchestration.
**Version:** qengine.mungil-adapter/v1.
**UI:** none. This contract must not create or require any new UI surface.

## 1. Boundary and ownership

QEngine remains the sole owner of the user prompt, user-visible workflow, generation execution, playable HTML artifact, preview, refinement and export. The adapter is an optional planning capability invoked by the existing server workflow before the current generator. It must not become a second product, provider router, asset registry, game runtime or generator.

The contract describes a staged capability boundary, not a claim that all stages exist in the current runtime.

- Implemented now: `concept_analysis` as bounded intent/provenance hints.
- Reserved for later stages: `adaptive_plan` and `production_task_graph`, subject to compatibility, rights, resource, validation and execution ownership review.
- No current code executes a task graph, dispatches providers or generates external assets.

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
  dimensionPreference?: '2D';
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
    selectedDimension: '2D';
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

## 8. Rights, provenance and release gates

1. The adapted `src/engine/conceptIntelligence.ts` source and its relevant tests were reviewed. Their visible commit history is authored by the user's GitHub account, and the user previously confirmed permission to adapt code they own. This is limited to code the user holds rights to; it is not blanket clearance for third-party contributions, dependencies or assets.
2. The inspected MungilEngine main root did not expose LICENSE/LICENSE.md/COPYING. Do not reuse other upstream source, dependencies, assets or binaries until their rights/provenance are established.
3. QEngine adapts only the pure concept-analysis module. Its checksum dependency on Mungil `bytecode.ts` was replaced with Node SHA-256; no bytecode/runtime dependency is imported.
4. Keep the server-side adapter behind a disabled-by-default feature flag. Do not change React components, UI or existing route response shape.
5. Verify build/lint/E2E, desktop/mobile, resource bounds, fallback and cancellation at the exact PR head.
6. Any broader compiler/runtime/provider/source or asset adoption requires separate rights, compatibility, dependency and security review.

**Current decision:** one user-authored concept-analysis module has been adapted for QEngine's server-side planning boundary. This is not full MungilEngine runtime integration; no Mungil compiler, bytecode/runtime, provider execution, asset pipeline, binary or UI is imported.

## Runtime implementation and verification note — 13 December 2026

QEngine adapts the user-authored `src/engine/conceptIntelligence.ts` module into `server/conceptIntelligence.ts`, with its relevant regression tests adapted into `server/conceptIntelligence.test.ts`. The deterministic heuristic analyzes game/character/hybrid/unknown intent, genres, mechanics, visual styles, platform mentions, dimensions, offline/FPS constraints, conflicts, ambiguities, missing information, completeness and quality scores. The upstream bytecode checksum dependency is replaced with Node SHA-256; no Mungil bytecode/runtime dependency is imported. The adapted module is server-only.

The bounded adapter in `server/mungilPlanningAdapter.ts` emits advisory hints only if all conditions hold: feature flag enabled, browser-only request, prompt within the 4,000-codepoint analyzer limit without truncation, game/hybrid intent, exactly one explicit 2D dimension, and no detected conflicts. 2.5D (no separate QEngine execution mode), 3D, unspecified/ambiguous dimensions, unknown or character-only intent, truncated prompts, conflicting constraints, Godot requests and disabled/malformed requests receive no hints and continue through QEngine's existing generation path. The original prompt, selected target platform, UI, route response and HTML validation remain authoritative.

The feature flag `QENGINE_MUNGIL_PLANNING_ENABLED` remains false by default. Hints are advisory and capped at 2,400 characters. Heuristic completeness/quality scores are not model confidence scores, validation scores or correctness guarantees. The adapter does not execute task graphs, call providers, generate assets or validate playable output.

Request lifecycle hardening is implemented in `server/requestLifecycle.ts` and `server.ts`:
- A pipeline deadline bounds generation to 180 seconds.
- Each streamed generation attempt has a 75-second deadline; timeout aborts the SDK client-side stream.
- Client disconnects propagate cancellation through generation, optional research and Godot embedding calls.
- Local waits race abort signals; retry backoff is abort-aware and no subsequent retry starts after cancellation.
- Transient generation failures are retried at most twice (1.5 seconds and 3 seconds); non-transient failures are not retried.
- Tests cover concept analysis, eligibility/fallback, retries, deadline normalization, pending-operation abort and response-close cancellation.

The Google Gen AI SDK's `abortSignal` is client-side cancellation. It does not guarantee that provider-side processing or billing stops after a client abort. No stronger claim is made.

No QEngine UI, CSS, navigation, route response schema, dependency version or lockfile was changed. No Mungil compiler, bytecode/runtime, provider execution, asset pipeline, binary or UI was imported. One user-authored concept-analysis module and its tests were adapted as described above. Broader reuse remains subject to rights/provenance review. CI results, live generation and deployment are separate release gates; no production readiness is implied here.
