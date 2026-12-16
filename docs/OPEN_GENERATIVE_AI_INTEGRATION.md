# Open Generative AI → QEngine Selective Integration

**Status:** audit and integration contract; implementation is not yet certified.
**Target:** `bowoheru37-crypto/QEngine`, root Vite/React + Express application.
**Upstream:** `https://github.com/Anil-matcha/Open-Generative-AI` (MIT).
**Branch:** `integration/open-generative-ai-qengine` → `main`.

## Executive decision

Do not copy the upstream repository wholesale. It is a separate Next.js/Electron monorepo with four npm workspaces, three required Git submodules, a shared studio package, a large Muapi model catalogue, and browser/Electron client code. QEngine is a Vite/React + Express application with its own provider router, Firebase identity and storage boundaries, typed asset manifest, Prompt Studio, workflow/runtime contracts and test gates. Replacing either application shell or merging the upstream workspaces would introduce conflicting app lifecycles, dependencies, auth, persistence and deployment assumptions.

Integrate capabilities through QEngine's existing ownership boundaries. Upstream code is reference material; each selected module must be adapted, licensed, threat-reviewed, tested and documented. The upstream MIT notice must accompany any copied or substantially adapted code.

## Verified upstream facts

- Upstream package version inspected: 2.1.0; license declared MIT.
- Root package uses Next.js 15, React 19, Electron, Vite and workspaces for studio, workflow-builder, ai-agent and design-agent.
- The workflow/agent/design packages are Git submodules; upstream setup explicitly requires recursive submodule initialization and package builds.
- `packages/studio/src/models.js` is a provider-specific model catalogue with model-specific endpoints, input fields, constraints and capability helpers.
- `packages/studio/src/muapi.js` submits to Muapi endpoints and polls generation results. Its client contract accepts an API key and sends it in the `x-api-key` request header; the upstream app also documents browser-local API key storage.
- Upstream capabilities include image/video/audio generation, image/video editing, lip sync, workflow authoring and conversational/design agents. Provider/model availability and parameter schemas are tied to Muapi and must not be represented as universally available.
- Upstream contributing guidance says there is no CI in that repository and requires contributors to run checks locally.

## QEngine ownership boundaries to preserve

- `server/aiProvider.ts`, `server/geminiClient.ts`, the server request lifecycle, provider router and existing OpenAI/Gemini adapters remain the canonical AI orchestration boundary.
- `src/components/PromptStudioView.tsx` and current prompt/asset attachment contracts remain the canonical Prompt Studio.
- `src/lib/assetManifest.ts`, `projectAssetImport.ts`, `assetStore.ts`, `projectAssetBundle.ts`, `projectGraphBundle.ts` and workspace adapters remain the canonical asset identity, validation, persistence and serialization path.
- Existing Scene/Map/Level contracts, Mungil typed IR/compiler/runtime and validators remain canonical. No second schema, serializer, runtime, workflow engine or agent registry may be introduced.
- Firebase Auth, Firestore and Storage rules remain authoritative for user identity, private game collections and cloud authorization. Muapi credentials must never be moved into browser code, Firebase documents, Vite variables or client localStorage.
- Existing Pages/Express deployment split, PWA scope, QDAS layout, mobile recovery, exact-head CI and integration governance remain in force.

## Capability disposition

| Upstream capability | QEngine integration decision | Required gate |
| --- | --- | --- |
| Image generation/editing | Reuse existing provider-neutral generation pipeline; add a provider adapter only if owner-approved credentials, server API contract and model capabilities are verified. | Contract tests, prompt/schema validation, abort, quota/rate-limit, output URL validation and provider-failure tests. |
| Video generation/editing | Extend existing media task abstraction only after a bounded async job lifecycle and secure output ingestion are defined. | Polling deadlines, cancellation, retries, webhook/poll security, output-size limits, media decode and mobile tests. |
| Audio/music generation | Map to existing audio/TTS asset kinds and generation lifecycle; do not add a parallel audio store. | MIME/signature inspection, duration/size limits, preview/decode failure, cloud authorization and playback cleanup. |
| Lip sync / recast / motion transfer | Candidate optional capabilities, not unconditional product features. | Privacy/consent UX, provider policy, explicit capability metadata, upload security, cost controls and E2E acceptance. |
| Workflow builder | Translate only compatible graph concepts into the existing QEngine workflow/runtime contract. | Typed node schemas, deterministic serialization, cycle/size limits, capability permissions and round-trip tests. |
| Agent/design-agent packages | Adapt useful planning patterns into the existing secured agent REST/MCP boundary; do not vendor duplicate agent runtimes. | Auth, tool allowlists, tenant isolation, bounded execution, audit logs and protocol/security tests. |
| Model catalogue | Treat as upstream provider metadata, not QEngine's universal truth. Normalize selected records into a provider-owned adapter and expose only verified capabilities. | Provenance/version pinning, schema validation, model availability check and no unsupported model claims. |
| Electron/local inference | Out of scope for the current browser-first QEngine production target. | Separate approved desktop/native roadmap, threat model and release pipeline. |

## Security and production constraints

1. Never accept a browser-supplied provider credential. Provider secrets are server-side only.
2. Do not proxy arbitrary user-supplied URLs. Validate upload/output URLs against strict schemes, hosts, redirects, content types and byte limits; defend against SSRF.
3. Do not store generated private media in public buckets or public Firestore records. Bind every object to Firebase UID and enforce Storage/Firestore authorization.
4. Do not trust upstream model metadata, output URLs, generated SVG/HTML, workflow nodes or uploaded media. Validate each boundary independently.
5. Use the existing request lifecycle for timeout, abort, idempotency, bounded polling and cleanup. Avoid upstream's long polling defaults without QEngine-specific limits.
6. Keep user consent, content/provider policy, cost estimates, quota/rate limits and observable error states explicit.
7. Retain the upstream MIT license and copyright notice for any copied/substantially adapted code; preserve existing QEngine and third-party notices.

## Implementation sequence and acceptance

- [x] Identify target repository, target branch and upstream source.
- [x] Inspect upstream package layout, license, model catalogue and provider client contract.
- [x] Inspect QEngine root package, active AI provider adapters, asset intake/preview and Firebase rules.
- [x] Create an isolated integration branch; do not write directly to `main`.
- [ ] Inventory upstream files and submodule contents against QEngine equivalents; record KEEP / ADAPT / REJECT / DEFER with provenance.
- [ ] Implement the smallest useful server-side provider-neutral adapter and normalized capability metadata, only after provider credentials/contract are approved.
- [ ] Extend existing Prompt Studio and asset pipeline only where an accepted capability is missing; preserve legacy asset migration and manifest compatibility.
- [ ] Add focused unit, API/security, Firebase rules and desktop/mobile browser tests using existing test runners.
- [ ] Run build, lint, planning/typed tests, world-document tests, asset-manifest tests, root and legacy E2E, security scans and exact-head CI.
- [ ] Update execution ledger, development log, completion checklist and PR with exact commit/test evidence.
- [ ] Promote only after all required checks and owner-side provider/Firebase/deployment gates pass.

## Explicit non-claims

This audit does not claim that upstream files have been copied, that Muapi credentials or account access exist, that any third-party generation endpoint is live, that Firebase rules/emulators have passed, that physical Android recovery has passed, or that QEngine is production-certified. No upstream feature is enabled merely because it exists in the source repository.
