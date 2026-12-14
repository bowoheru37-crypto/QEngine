# QEngine ChatGPT Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make QEngine callable from ChatGPT conversations through a secure remote MCP integration that can create, preserve, revise, validate, and export playable browser-game projects.

**Architecture:** Extend the existing MCP bridge and canonical Agent API; do not add a second generation pipeline. Deploy the MCP edge separately from the Node Agent API, and require verified per-user identity plus Gemini BYOK before enabling user-facing generation or project writes.

**Tech Stack:** Existing Node 22 MCP service, official `@modelcontextprotocol/server` and client SDKs, Express/TypeScript Agent API, existing Firebase client/Auth/Firestore architecture, Cloudflare Workers as preferred MCP edge candidate, GitHub Actions CI.

**Spec:** `docs/superpowers/specs/2026-12-15-chatgpt-qengine-integration-design.md`

## Global Constraints

- Work only on `integration/asset-workspace-mainline` and preserve the existing Draft PR #74.
- Do not write to `main`, force-push, create a duplicate MCP service, or merge until exact-head gates pass.
- Keep `runGameGenerationPipeline` and the existing retry/cancellation/streaming/refinement logic as the sole generation owner.
- Preserve the current Agent API output contract and `2D | 3D` dimension boundary.
- Keep the machine MCP bearer boundary separate from user OAuth/Firebase identity.
- Every end user must use their own Gemini API key and Google Cloud project; no owner-key or paid-provider fallback.
- Do not store plaintext Gemini keys in browser storage, Firestore, logs, URLs, or generated files.
- Keep `services/qengine-mcp` on Node >=22 until a Worker-specific entrypoint is proven compatible.
- Static preflight is not proof of playable runtime or physical Android acceptance.
- Keep issue #36 open until its own full acceptance checklist has evidence.

## Review Focus

- Missing/expired/revoked/wrong-project user identity must fail closed; test all token classes.
- Cross-user project or credential access must be impossible; test two distinct users against every read/write operation.
- Duplicate/retried generation must not create duplicate projects or consume quota twice; test idempotency and replay.
- Client disconnect/timeout during generation must cancel safely without corrupting a saved revision; test abort before and after persistence.
- Large/malformed artifacts and assets must be bounded and must never leak credentials; test size limits, sanitization, and secret scans.

---

### Task 1: Establish current contract and runtime compatibility

**Files:**
- Read: `services/qengine-mcp/src/mcp.mjs`
- Read: `services/qengine-mcp/src/server.mjs`
- Read: `services/qengine-mcp/src/security.mjs`
- Read: `services/qengine-mcp/test/protocol.test.mjs`
- Read: `docs/QENGINE_AGENT_API_OPENAPI.yaml`
- Read: `docs/AI_PROVIDER_AND_CHATGPT_INTEGRATION.md`
- Modify: `docs/AI_PROVIDER_AND_CHATGPT_INTEGRATION.md` only when findings change the documented contract.

**Interfaces:**
- Consumes: `createQEngineMcpHandler(config, fetchImpl)`, current health/generate Agent API paths.
- Produces: verified compatibility matrix for Node MCP and any Cloudflare Worker adapter; no new route is assumed.

- [x] Re-read the exact current PR head and compare MCP/API source against the canonical OpenAPI file.
- [ ] Add tests for any discovered contract mismatch before changing production code.
- [ ] Verify Cloudflare Worker support for the installed MCP SDK and Node compatibility modules with a minimal isolated adapter test.
- [ ] Record unsupported runtime modules and required bindings; do not deploy if the adapter requires unsupported Node server APIs.

### Task 2: Add a remote Worker entrypoint without replacing the Node service

**Files:**
- Create only if runtime compatibility is verified: `services/qengine-mcp/src/worker.mjs`
- Create only if needed: `services/qengine-mcp/test/worker.test.mjs`
- Modify: `services/qengine-mcp/package.json` only if a justified test/deploy script is needed.
- Modify: `services/qengine-mcp/README.md`

**Interfaces:**
- Consumes: existing `createQEngineMcpHandler` and security/config helpers.
- Produces: Worker `fetch(request, env, ctx)` entrypoint using the same MCP handler and the existing `/mcp` protocol path.

- [x] Write a failing contract test for the missing Worker entrypoint, then add regression coverage for invalid bearer tokens, wrong hosts/origins, unsupported methods, body limits, and protocol discovery.
- [x] Run the focused test and confirm the expected failure before implementation (the missing Worker export assertion failed as expected).
- [x] Implement the smallest Worker adapter; it delegates to the existing MCP handler and does not duplicate tool schemas, upstream retry policy, or generation logic.
- [x] Add streaming-response lifecycle tests and verify handler cleanup on completion and client cancellation. Live upstream cancellation remains a deployed-runtime acceptance check.
- [x] Run `cd services/qengine-mcp && npm test` in CI (21 passed, 0 failed on checkpoint `c66894a2ba3fbff70b445793691b09a2c83a6e7e`).
- [x] Keep the Node `server.mjs` entrypoint and local run instructions intact.

### Task 3: Provision remote MCP hosting and deployment controls

**Files:**
- Create: deployment workflow/config only after the Worker adapter passes CI.
- Modify: `services/qengine-mcp/README.md`
- Modify: `docs/AI_PROVIDER_AND_CHATGPT_INTEGRATION.md`

**Interfaces:**
- Consumes: Worker entrypoint from Task 2.
- Produces: public HTTPS MCP endpoint, `/healthz`, versioned deployment, and rollback instructions.

- [ ] Inspect Cloudflare account plan, Worker quotas, and available deployment capabilities before provisioning.
- [ ] Define server-only secret bindings for MCP authentication and upstream Agent API authentication; never commit values.
- [ ] Deploy a non-production Worker only after a verified Agent API HTTPS origin exists.
- [ ] Verify MCP initialize, tool discovery, health, unauthorized access, allowed origin, bounded body, timeout, and streaming behavior against the deployed endpoint.
- [ ] Record the deployed URL and exact version/commit; do not claim ChatGPT is connected until the ChatGPT tool scan succeeds.
- [ ] Keep a rollback target and health check before production promotion.

### Task 4: Implement user identity and Gemini BYOK as a separate security boundary

**Files:**
- Modify: `server/agentAuth.ts` or a focused Firebase Admin verifier module.
- Create: focused encrypted credential-vault module and tests.
- Modify: `server/geminiClient.ts` and its consumers only through request-scoped dependency injection.
- Modify: `server.ts`, `firestore.rules`, package manifests/lockfile, and the existing BYOK documentation as required.
- Test: identity, vault encryption/rotation, owner isolation, request-scoped provider, and every Gemini call site.

**Interfaces:**
- Consumes: verified Firebase ID-token UID; encrypted UID-keyed credential record.
- Produces: request-scoped Gemini provider context; never exposes raw key outside the trusted server request lifecycle.

- [ ] Write failing tests for invalid tokens, wrong Firebase project, owner isolation, ciphertext tampering, missing master key, and key rotation.
- [ ] Run tests to verify they fail for the intended missing behavior.
- [ ] Implement Firebase Admin verification and AES-256-GCM versioned envelope storage; require a backend secret-manager master key.
- [ ] Implement create/status/replace/delete credential operations with server-only Firestore access and client-deny rules.
- [ ] Inject the owning user's Gemini key through explicit request context across generate, stream, refine, AI assist, and TTS.
- [ ] Prove no user-facing route can fall back to the process-wide owner key, another user's key, or OpenAI/paid provider.
- [ ] Add per-user shared rate/concurrency limits and safe quota error mapping.
- [ ] Run `npm run test:gemini-client`, `npm run test:planning-adapter`, `npm run build`, and Firebase rules/security workflows.
- [ ] Do not enable the feature in production until encryption-key provisioning, Firestore rules, backup/rotation, and live smoke tests are evidenced.

### Task 5: Add canonical project lifecycle contracts and MCP tools

**Files:**
- Modify: `docs/QENGINE_AGENT_API_OPENAPI.yaml`
- Modify: existing Agent API handlers in `server.ts`
- Modify: canonical game/project repository and schemas only after source inspection.
- Modify: `services/qengine-mcp/src/mcp.mjs`
- Test: Agent API integration tests and MCP protocol tests.

**Interfaces:**
- Proposed REST operations (final names must match the accepted OpenAPI design): create project, get project/revision, get generation status, refine project with expected revision, export/download artifact.
- Proposed MCP tools must call only those versioned REST operations; MCP must not contain game-generation or persistence logic.

- [ ] Inspect existing game repository, persistence, project graph, and asset ownership contracts; select the canonical store rather than creating a parallel one.
- [ ] Write failing API tests for create/get/refine/export, ownership, expected-revision conflict, idempotency, cancellation, and malformed inputs.
- [ ] Define request/response schemas and update OpenAPI before implementing handlers.
- [ ] Implement project lifecycle operations by invoking the existing generation/refinement pipeline and canonical persistence layer.
- [ ] Add MCP tools only after corresponding Agent API handlers and integration tests pass.
- [ ] Ensure large HTML/assets are returned as authenticated or expiring artifact references, not unbounded inline payloads.
- [ ] Test that a follow-up prompt modifies the same project and creates a new immutable revision.
- [ ] Preserve existing web generator/refinement behavior and browser project compatibility.

### Task 6: End-to-end ChatGPT and playable-game acceptance

**Files:**
- Modify: `services/qengine-mcp/test/` and existing Agent API/browser E2E tests.
- Modify: `.github/workflows/qengine-mcp.yml` and relevant existing CI only where necessary.
- Modify: `docs/AI_PROVIDER_AND_CHATGPT_INTEGRATION.md` and `docs/WEB_EXECUTION_LEDGER.md`.

**Interfaces:**
- Consumes: deployed MCP endpoint, authenticated user, BYOK credential, project lifecycle tools.
- Produces: reproducible evidence for prompt → playable game → revision → export.

- [ ] Test the real ChatGPT tool discovery and authorization flow on an eligible account or through the approved public plugin review path.
- [ ] Test create → status → get → refine → get new revision → export/download.
- [ ] Test two-user isolation and user-key rotation/revocation.
- [ ] Run Chromium desktop/mobile E2E, secret scanning, build/typecheck, focused MCP/API tests, and exact-head repository CI.
- [ ] Test the resulting game in browser runtime; record console errors and gameplay checks separately from static preflight.
- [ ] Perform representative low-end Android testing for touch controls, memory, frame stability, orientation, and download/play flow.
- [ ] Update the ledger with exact SHAs, workflow IDs, commands, pass/fail results, blockers, and remaining acceptance.
- [ ] Keep PR #74 Draft until the scoped acceptance is complete; do not merge or close issue #36 prematurely.

## Execution notes

- Execute tasks sequentially because authentication and API contracts are prerequisites for write-capable MCP tools.
- Use test-first development for each behavior change.
- If Cloudflare Worker runtime compatibility fails, stop that hosting task and document the concrete blocker; do not rewrite the backend or silently switch hosting.
- If ChatGPT plan eligibility blocks private custom MCP use, do not represent a private endpoint as usable from the user's Free account. Evaluate public app review as a separate release path.


## Progress checkpoint — 2026-12-15

- **Task 1:** Source and contract audit completed. Actual Cloudflare runtime/deployed smoke verification remains pending.
- **Task 2:** Worker fetch adapter, auth/host/origin/body-limit checks, streaming lifecycle cleanup, pinned bundling, and CI artifact generation implemented. MCP CI passed 21/21 tests and generated a 960,055-byte Worker bundle with only `node:crypto` external. This is not a deployed Worker acceptance.
- **Task 3:** BLOCKED pending a verified public Agent API HTTPS origin and production secrets. Cloudflare account has no deployed QEngine Worker yet.
- **Task 4:** NOT STARTED. Firebase client Auth and Firestore exist, but server Firebase Admin verification, encrypted per-user Gemini BYOK vault, and per-request Gemini injection are not implemented. Existing global Gemini key must not be used for multi-user requests.
- **Task 5:** NOT STARTED. Existing canonical game persistence is `games/{gameId}`; the Agent API has no project lifecycle/revision routes. Do not create a parallel project store or expose the browser-only refine route through MCP.
- **Task 6:** BLOCKED by the prior tasks and ChatGPT plan eligibility. Free users need an approved public plugin route; private custom MCP connection creation is not available on the current Free plan.
- Exact source checkpoint: `c66894a2ba3fbff70b445793691b09a2c83a6e7e`; MCP workflow run: `49416591498`; artifact ID: `16820900971`.
