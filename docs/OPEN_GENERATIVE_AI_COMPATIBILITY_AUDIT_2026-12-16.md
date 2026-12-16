# Open Generative AI — QEngine Compatibility and Adoption Audit

**Audit date:** 2026-12-16  
**Source repository:** [Anil-matcha/Open-Generative-AI](https://github.com/Anil-matcha/Open-Generative-AI)  
**Audited source ref:** `main` at `21cf0fe548d973301e20d76349a483e27de89314`  
**QEngine baseline:** `main` at `8518ebee2d81d129ab24321e5444c58b65ef8ffa`  
**Decision:** selective, non-destructive reuse only; no upstream runtime, UI, dependency or provider was copied in this audit unit.

## 1. Purpose and decision rule

The owner authorized a broad review of AI, agent, MCP and other capabilities from the source repository, with a strict constraint: do not add arbitrary features, modules, components or UI elements that do not already belong to QEngine.

Accordingly, "compatible" means all of the following are true:

1. The capability maps to an existing QEngine product flow or an explicit open acceptance criterion.
2. Its API, identity, persistence, security and lifecycle contracts can be adapted without creating a parallel owner.
3. Its dependencies and licensing/provenance are understood.
4. It can be tested through QEngine's existing test and release gates.
5. It does not silently introduce a new paid provider, secret, hosting service, UI surface or production obligation.

A visually similar upstream screen or a package name is not sufficient evidence of compatibility.

## 2. Repository and architecture snapshot

### Source repository

- Source HEAD: `21cf0fe548d973301e20d76349a483e27de89314`.
- Root package: private workspace, version `2.1.0`, MIT.
- The root application combines Next.js and a Vite/Electron renderer.
- `packages/studio` exports Image, Video, Audio, Workflow, Agent, Design Agent, MCP/CLI, Lip Sync, Cinema, Marketing, Clipping, Layers, Motion Control and related studios.
- The studio package depends on React, workflow-builder and AI-agent packages, plus a large model catalog and MuAPI client.
- The HTTP browser path routes API requests through the source application's `/api` proxy; generation calls send the supplied credential as an `x-api-key` header to the MuAPI-compatible API and use a request/poll/result lifecycle.
- The source root references three external Git submodules: `Open-Poe-AI`, `Vibe-Workflow` and `Open-AI-Design-Agent`. They are pinned external repositories, not source files contained in this repository tree. Their internal implementation and licenses must be audited independently before any reuse.

### QEngine

- Main HEAD at audit start: `8518ebee2d81d129ab24321e5444c58b65ef8ffa`.
- Primary application: existing Vite/React application in `src/`; Express API in `server.ts` and `server/`.
- Existing AI provider router: `server/aiProvider.ts`, with server-side OpenAI Responses and Gemini provider handling for the canonical browser-game generation/refinement contract.
- Existing authenticated agent surface: `/api/agent/health` and `/api/agent/generate`, protected by `server/agentAuth.ts`.
- Existing multi-agent stage contract: `server/multiAgentContract.ts`.
- Existing MCP bridge: `services/qengine-mcp/`, with protocol/security tests and the QEngine health/game-generation tools.
- Existing product surfaces include Prompt Studio, Asset Studio, Workflow Editor, Project Workspace, Quality Center and the current asset/generation pipelines.
- Existing package scripts and test suites are defined in the root `package.json`; this audit does not add a second test framework.

## 3. Compatibility matrix

| Upstream capability | Existing QEngine owner / evidence | Decision | Reason and permitted next step |
|---|---|---|---|
| Prompt composition and model parameters | `src/components/PromptStudioView.tsx`, `src/data/promptCapabilities.ts`, existing prompt presets and server provider contract | **Reuse QEngine; no component copy** | Upstream composer/model controls are tied to its studio package and MuAPI model schema. Only a small pure helper may be considered later if a specific existing Prompt Studio defect is demonstrated and covered by tests. |
| Image generation and image editing | Existing Asset Studio and game-asset attachment pipeline; no equivalent MuAPI image-generation route in the current QEngine contract | **Not adopted in this scope** | Adding a new media-generation provider, endpoint, job lifecycle, UI and billing/credential path would create a new capability rather than integrate an existing one. Existing image upload/import/preview acceptance remains under issue #36. |
| Video generation, video editing, motion and lip sync | Existing media metadata/asset contracts are not proof of a connected video-generation or playback workflow | **Not adopted** | Upstream functions rely on MuAPI-specific endpoints, model fields, polling and hosted media URLs. QEngine must not advertise or enable video generation/preview without an approved existing acceptance scope and a complete bounded pipeline. |
| Audio generation | Existing game audio/Web Audio and asset intake paths | **Not adopted as generation** | Audio playback/synthesis and uploaded audio assets are not equivalent to provider-backed music/audio generation. Do not add a parallel media generator. |
| Model catalog and capability registry | Existing `server/aiProvider.ts` and QEngine prompt capability registry | **Keep QEngine canonical contracts** | Upstream model catalog describes MuAPI endpoints and parameter schemas. It cannot be imported as an OpenAI/Gemini registry or silently change QEngine's provider routing. |
| Agent Studio and agent package | `server/agentAuth.ts`, `server/multiAgentContract.ts`, Agent REST API and issue #28 | **No direct copy** | Upstream Agent Studio is coupled to its own service and an external `Open-Poe-AI` submodule. QEngine's authenticated API and agent-workflow acceptance remain canonical. Future reuse requires a separately reviewed, provider-neutral adapter that satisfies issue #28; no new agent UI is authorized by this audit. |
| Design Agent | Existing Prompt Studio / game design planning and the external `Open-AI-Design-Agent` submodule | **Deferred pending separate audit** | The pinned submodule is not included in the source tree. Its code, dependencies, license, runtime requirements and overlap with QEngine planning must be inspected before considering any adapter. |
| Workflow Studio / visual workflow builder | Existing `src/components/WorkflowEditorView.tsx` and current project workflow/graph contracts | **Keep QEngine workflow owner** | Upstream workflow operations are backed by MuAPI workflow APIs and the external `Vibe-Workflow` submodule. Similar visual terminology does not establish schema, persistence, permission or execution compatibility. No second workflow engine is introduced. |
| MCP and CLI | Existing `services/qengine-mcp/`, `docs/AI_PROVIDER_AND_CHATGPT_INTEGRATION.md`, Agent REST/OpenAPI contracts | **Keep QEngine MCP canonical** | The inspected upstream `McpCliStudio` is primarily a static guide to `muapi-cli`, `muapi-mcp-server` and MuAPI skills. It is not a QEngine MCP server implementation. QEngine currently exposes only operations backed by its secured Agent API; no additional tools are added without a matching authenticated QEngine API and acceptance tests. |
| Cinema, clipping, marketing, influencer, recast, layers and motion-control studios | Existing game prompt, asset and runtime flows | **Not adopted** | These are distinct media-production workflows, not demonstrated gaps in existing QEngine product behavior. |
| Electron/local inference | QEngine's browser-first web architecture and deployment boundaries | **Excluded** | Electron, local model binaries, desktop installers and local GPU inference are outside the active web product scope. |

## 4. Security, data and lifecycle findings

1. **Provider boundary:** Upstream MuAPI requests and model parameters are service-specific. QEngine's OpenAI/Gemini provider router owns structured game generation and refinement; no provider fallback or endpoint substitution is allowed.
2. **Credential handling:** Upstream client calls pass an API key in the `x-api-key` header. The inspected `persistKey.js` scopes local persistence keys using a hash, but that helper alone does not establish the full credential storage, encryption, rotation or revocation policy. Do not copy credential handling by inference. QEngine's server-only provider secrets and authenticated user credential rules remain authoritative.
3. **Generation lifecycle:** Upstream uses its own submission and polling/result normalization contract. QEngine already owns request cancellation, retry, streaming and artifact acceptance. Do not transplant a second polling/retry/cancellation implementation.
4. **Media trust:** An upstream result URL is not a QEngine-accepted asset. Any future adapter must use the canonical asset intake/validation, safe URL and project identity rules; it must not persist an arbitrary remote URL as a trusted asset.
5. **Agent/MCP permissions:** Upstream UI examples and CLI commands do not prove authorization parity. QEngine MCP tools must remain limited to secured operations backed by QEngine's canonical REST contract.
6. **Dependency and provenance:** The root source package is MIT. Any later copied substantial code must retain the upstream copyright and MIT notice. The three external submodules need their own license/provenance review; the root repository's MIT license does not establish the submodules' licensing.
7. **Resource constraints:** Upstream media generation and desktop local inference assumptions are not evidence of suitability for QEngine's low-resource mobile browser target.

## 5. Existing QEngine work that remains the target

This audit does not replace or close existing work:

- **Issue #36 — Web Asset Pipeline:** continue only the existing safe upload/import/preview/export acceptance. Keep unsupported formats explicitly unsupported until handlers and tests prove them.
- **Issue #28 — hybrid generation, agent workflow and quality gates:** continue the existing agent/workflow acceptance using QEngine contracts, progress, permissions, cancellation, retries, artifact ownership and evidence.
- **Issue #98 — production API hosting:** remains a separate owner-approved hosting and live API verification blocker; importing an upstream hosted service is not an acceptable substitute.
- **MCP deployment:** QEngine's MCP bridge remains implemented but unhosted/unconnected until the existing deployment and owner-side configuration gates are satisfied.

## 6. Test and adoption gates

No upstream runtime or application code was copied by this audit. Therefore no claim is made that upstream generation, live credentials, billing, model output or external submodules have been tested inside QEngine.

For any future bounded code adoption:

1. Identify the exact unmet QEngine acceptance criterion and current canonical owner.
2. Verify source path, pinned revision, dependency closure, license and external-service assumptions.
3. Define compatibility and security tests before implementation.
4. Reuse the existing QEngine validators, serializers, persistence, provider router, lifecycle, test runner and workflow.
5. Run focused tests, root build/typecheck/lint, relevant Agent API and MCP tests, and desktop/mobile E2E as applicable.
6. Verify all required checks on the exact final PR head. A new commit invalidates earlier exact-head evidence.
7. Do not merge to `main`, enable a paid provider, provision hosting or claim production readiness without the existing owner/release gates.

## 7. Audit outcome

**Accepted:** repository inventory, architecture comparison, license/provenance review boundary, security/lifecycle comparison and explicit adoption/exclusion decisions.

**Not accepted:** copying upstream UI, adding MuAPI or another media provider, importing external submodules, adding new Agent/MCP tools, introducing new dependencies, or claiming that the source application's studios are now QEngine capabilities.

This is a compatibility decision record, not an implementation or production-readiness claim.
