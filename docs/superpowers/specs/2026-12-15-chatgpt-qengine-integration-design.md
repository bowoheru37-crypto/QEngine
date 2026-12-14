# QEngine ChatGPT Integration — Design

**Date:** 2026-12-15  
**Status:** Approved direction; implementation and deployment remain in progress.  
**Repository:** `bowoheru37-crypto/QEngine`  
**Execution branch:** `integration/asset-workspace-mainline`  
**Current integration PR:** #74 (Draft; do not merge until exact-head acceptance gates pass).

## Intent

Allow a user to describe a game in a ChatGPT conversation and have QEngine perform the real generation workflow, return a playable result, and preserve project identity for later conversational revisions. The user should not need to open the QEngine website merely to start or revise a game. The QEngine website remains the visual workspace for editing, previewing, organizing, and exporting projects.

## Goals

- Expose QEngine capabilities through the existing MCP service, not a second generator.
- Preserve the canonical QEngine Agent API and `runGameGenerationPipeline` as the sole generation owner.
- Support game creation, status/result retrieval, project continuity, revision, and export through explicit versioned contracts.
- Return verifiable artifacts and validation status; never equate static preflight with a playable-device test.
- Keep the experience mobile-first and safe for low-memory Android devices.
- Support per-user Gemini Free Tier credentials (BYOK) without consuming the project owner's key on behalf of end users.
- Keep all changes on `integration/asset-workspace-mainline`, under the existing Draft PR #74; do not write to `main`.

## Non-goals

- Rebuild the QEngine web app, generator, Mungil compiler, binary toolchain, asset pipeline, or game runtime.
- Create a parallel Gemini retry/streaming/refinement pipeline.
- Claim native APK/AAB generation in the current web-first phase.
- Deploy or enable paid infrastructure without verifying cost, limits, and the user's existing account configuration.
- Claim direct ChatGPT custom-MCP access from a Free account. OpenAI currently limits custom MCP connection creation and full write/modify access by plan; public plugin-directory availability requires a separate review/approval path.

## Current verified baseline

- The active branch is `integration/asset-workspace-mainline`; PR #74 is open and Draft.
- Current PR head at design time: `24c8acda26205865f60b9a2968d7d2e523bd48f4`; base `main`: `495c90942a0a934638d7a4b9db6159b13b4531fd`.
- On that exact head, GitHub Actions reported success for the production build, desktop/mobile E2E, Prompt Studio static checks, root React/PWA checks, MCP bridge install/security tests, secret scanning, and headless Agent API build/smoke. GitHub Pages deployment was skipped. These results do not validate later commits.
- `services/qengine-mcp/` already contains a stateless Streamable HTTP MCP bridge with `qengine_health` and `qengine_generate_game`.
- The bridge currently requires machine bearer secrets, calls `GET /api/agent/health` and `POST /api/agent/generate`, and is not hosted or connected to ChatGPT.
- The current Agent API contract does not expose project persistence or refinement to MCP. Do not invent these routes or claim those capabilities exist.
- Cloudflare account access is connected, but the account currently has no deployed Worker scripts. No public MCP URL or backend URL has been verified.
- The approved Gemini BYOK architecture is documented in `docs/AI_PROVIDER_AND_CHATGPT_INTEGRATION.md` and `docs/WEB_EXECUTION_LEDGER.md`; it is explicitly not implemented. The current server still has a process-wide Gemini key path, and user-facing routes do not yet enforce Firebase ID-token auth.

## Approaches considered

1. **Create another MCP/generator service.** Rejected: duplicates existing contracts and creates competing retry, validation, and persistence paths.
2. **Expose the existing Node MCP service unchanged and use one shared machine token for every user.** Rejected as the final user-facing model: it does not establish end-user identity or satisfy per-user Gemini BYOK and project isolation.
3. **Extend the existing MCP bridge and canonical Agent API, add a remote hosting adapter, and introduce user-scoped OAuth/credential context before enabling user actions.** Selected: preserves existing work, keeps one generation owner, and provides a secure path to conversational creation and revisions.

## Target architecture

1. **ChatGPT app / MCP client:** sends natural-language game requests and later revision instructions to the QEngine MCP tools. Direct custom MCP creation is plan-gated; for Free users, a public plugin-directory route may be evaluated, but it is not guaranteed until OpenAI approves the app.
2. **Remote MCP edge:** host the existing stateless MCP handler behind a public HTTPS Streamable HTTP endpoint. Cloudflare is the preferred edge candidate because the account is connected; verify Worker runtime compatibility and current plan limits before deployment. Do not replace the Node backend with a Worker merely to host MCP.
3. **Canonical QEngine Agent API:** continues to own planning, provider routing, generation, sanitization, artifact validation, and accepted output contracts. Add project/revision operations only after their REST contracts, ownership, idempotency, and tests are defined.
4. **User identity:** user-facing operations require an authenticated, verified user identity. The existing MCP machine bearer token is not a user identity and must not grant access to another user's project or Gemini key.
5. **Gemini BYOK:** each user supplies their own Google AI Studio / Gemini Developer API key and project. Follow the approved encrypted Firestore vault design in the existing integration document. Missing credentials fail closed; no owner-key, other-user-key, OpenAI, or paid-provider fallback.
6. **Project continuity:** use the existing canonical project/game repository and schemas after inspection. Keep game source, asset bytes, and project metadata in their established storage boundaries; do not create a competing project store.
7. **Artifacts:** MCP returns project identifiers, revision identifiers, safe status/validation metadata, and expiring or authenticated download references. Avoid returning large HTML/assets inline where a file reference is more appropriate.

## Authentication and security boundaries

- Keep machine-to-machine MCP-to-Agent authentication distinct from end-user OAuth/Firebase identity.
- Use an authorization-code flow with PKCE and refresh-token support for a ChatGPT-facing user connection, or another explicitly supported per-user auth contract. Do not assume a Firebase Google sign-in token is automatically a valid MCP OAuth token.
- Backend derives UID only from verified server-side identity; never trust a body-supplied UID.
- Never place Gemini keys in browser storage, URLs, prompts, logs, analytics, or generated artifacts.
- Store Gemini keys only as authenticated ciphertext (AES-256-GCM, versioned envelope) with the master key in a hosting secret manager; Firestore client rules deny client access to credential records.
- Use request-scoped provider context; no mutable process-global active-user key/client.
- Add ownership checks, bounded inputs/outputs, idempotency, cancellation, quotas/concurrency controls, safe logs, and audit events.
- User approval is required before destructive project operations or external publishing.

## Delivery stages

### Stage 1 — Remote MCP readiness
- Preserve existing MCP tools and protocol/security behavior.
- Add a hosting-compatible fetch entrypoint only after verifying the Cloudflare Worker runtime and SDK compatibility.
- Establish deployment configuration, secret names, health checks, rollback, and CI verification.
- Do not claim ChatGPT connectivity until a public HTTPS endpoint and actual tool discovery are verified.

### Stage 2 — User identity and Gemini BYOK
- Implement Firebase Admin token verification and user-scoped encrypted credential storage using the approved design.
- Inject credentials through request-scoped provider context across every user-facing Gemini call site.
- Keep the machine Agent API policy separately documented and tested.
- Fail closed when user identity, key, encryption key, or Firestore access is unavailable.

### Stage 3 — Conversational project lifecycle
- Define versioned REST contracts for create/get/status/refine/export using the canonical project model.
- Implement optimistic revision checks and idempotency before exposing write tools.
- Add MCP tools only when each REST operation is implemented and covered by backend integration tests.
- Preserve generation/refinement pipeline behavior and the existing HTML game output contract.

### Stage 4 — Playable acceptance and rollout
- Test prompt-to-game, follow-up revision, project retrieval, export/download, ownership isolation, cancellation, quota errors, and recovery end-to-end.
- Validate in Chromium desktop/mobile and on a representative low-end Android device.
- Separate static preflight, browser runtime acceptance, and physical-device acceptance in all reports.
- Deploy only after exact-head CI and operational checks; maintain rollback and monitoring evidence.

## Acceptance criteria

- [ ] A remote MCP endpoint is deployed over HTTPS and its tool list is discovered by an eligible ChatGPT client.
- [ ] Authentication is per-user and refreshable; machine credentials are not exposed to clients.
- [ ] User A cannot read, revise, export, or use User B's project or Gemini credential.
- [ ] End-user generation uses only that user's Gemini key/project; missing key fails closed.
- [ ] Prompt-to-game returns a validated artifact and truthful validation level.
- [ ] Follow-up revisions update the same project with revision conflict protection.
- [ ] Export/download works without leaking private assets or credentials.
- [ ] Desktop/mobile E2E, security scans, exact-head CI, and physical-device checks are recorded.
- [ ] Documentation, execution ledger, and PR body reflect exact implementation and evidence.
- [ ] No direct main write, force push, premature merge, or premature closure of issue #36.

## Explicit blockers

- ChatGPT Free cannot currently create a custom MCP server connection. A public plugin-directory route is a separate submission/review path and is not guaranteed.
- The existing MCP service is unhosted; Cloudflare currently has no QEngine Worker deployed.
- The Agent API backend requires a verified production HTTPS origin and its own server-only secrets.
- Gemini BYOK infrastructure (Firebase Admin, encrypted credential vault, encryption secret, Firestore rules, and per-user quotas) is not provisioned or implemented.
- No end-user project/revision REST contract exists in the current Agent API.
