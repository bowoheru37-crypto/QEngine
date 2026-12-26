# QEngine AI Provider and ChatGPT Integration

**Status:** repository implementation and deterministic CI verification complete for this phase. No hosting, deployment, production-secret setup, or live provider calls are part of this delivery; those remain owner-managed follow-up work.

## 1. Provider routing

QEngine owns the generation contract and validation. Providers return structured JSON; they do not control routing, file access, browser execution, or acceptance policy.

| `AI_PROVIDER` | Browser game generation/refinement | Fallback |
|---|---|---|
| `auto` (default) | Confirmed Gemini Free Tier only when both Free Tier attestation and shared-key opt-in are present; paid providers are never selected without an explicit paid opt-in | If no provider is allowed, the browser app uses its local procedural generator |
| `gemini` | Gemini only when its Free Tier/shared-key gates or explicit paid opt-in pass | No silent provider switch |
| `openai` | OpenAI Responses API only when explicit paid opt-in is enabled | No silent provider switch |

Server secrets and cost controls:
- `OPENAI_API_KEY`: OpenAI API Platform key; separate from a ChatGPT subscription. A configured key alone never authorizes a request.
- `AI_ALLOW_PAID_PROVIDER`: defaults to `false`; retired; paid OpenAI and paid Gemini inference are hard-disabled in code.
- `OPENAI_MODEL`: optional model override; default `gpt-6.2-sol`.
- `OPENAI_MAX_OUTPUT_TOKENS`: bounded to 1,024–64,000; invalid values use the safe default.
- `GEMINI_API_KEY`: shared process-wide key. Never expose it to the browser. It is blocked unless the two Free Tier gates or paid opt-in pass.
- `GEMINI_API_FREE_TIER_CONFIRMED`: operator attestation that the specific Google AI Studio project is eligible for Gemini Free Tier and has no Cloud Billing account linked. The key itself cannot prove this.
- `AI_ALLOW_SHARED_GEMINI_FREE_TIER`: defaults to `false`. A deliberate opt-in to let multiple users consume one process-wide Free Tier quota. This conflicts with the desired per-user BYOK direction and must stay off unless its quota trade-off is explicitly accepted.

**Cost-safety limitation:** these environment gates prevent accidental provider selection, but the Gemini Free Tier flag is an operator attestation—not an API-verifiable billing guarantee. Keep billing unlinked and check AI Studio's project tier/usage. When no allowed provider is configured, the browser uses the local procedural generator. That local path costs no AI-provider inference fees, but its quality/capabilities are materially narrower than a hosted frontier model.

OpenAI requests use the Responses API with strict JSON Schema output. The existing QEngine output schema is translated server-side; the browser never receives either provider key. Both generation and refinement use the same provider policy. Request cancellation is propagated to OpenAI fetches and Gemini SDK calls where supported.

## 2. Capability boundaries

OpenAI-only browser generation and refinement do not require Gemini. The following existing features still use Gemini and are not yet provider-neutral:
- Godot subsystem semantic embeddings/index lookup.
- Google Search Grounding and Gemini URL-context research.
- Gemini text-to-speech announcer audio.

For this web-first delivery, browser-game generation is the primary route. Godot source packaging is optional and requires its existing Gemini embedding capability. Search grounding is optional; without Gemini it is skipped and generation continues. TTS is an optional enhancement, not a prerequisite for a playable browser game.

## 3. ChatGPT → QEngine: current integration boundary

The secured, provider-neutral REST bridge exposes:
- `GET /api/agent/health`: authenticated provider readiness.
- `POST /api/agent/generate`: generate a self-contained browser game through the QEngine pipeline.

These endpoints and the OpenAPI schema are usable by generic API clients. **They are not yet a live ChatGPT plugin connection.** Custom GPT Actions are no longer a viable path for new personal-account integrations: OpenAI scheduled standard Custom GPT retirement for 11 December 2026, and new GPT creation is unavailable on personal ChatGPT accounts. The supported direction is a ChatGPT Plugin/MCP integration. See the current [GPT availability and retirement guidance](https://help.openai.com/en/articles/8554397-creating-and-editing-gpts).

A Streamable HTTP MCP bridge is implemented in `services/qengine-mcp/` and tested locally in CI. It is a reusable, currently unhosted integration option—not a live ChatGPT connection. This phase intentionally does not provision hosting, publish an endpoint, create a private ChatGPT app, or configure production secrets. The REST/OpenAPI contract can also be adapted later for an owner-managed Google AI Studio/server workflow.

The REST bridge remains a stable API surface for non-ChatGPT clients. When an owner-managed server integration is configured, set `QENGINE_AGENT_API_KEY` to a random secret of at least 32 characters and store it only in that server's secret manager. Never commit or expose it to browser code. The OpenAPI file documents this generic REST surface; it is not an instruction to configure a retired GPT Action.

The generate endpoint returns the complete HTML source. It does not itself publish a hosted game URL or create a native APK/AAB. Native builds remain deferred in the web-first phase.

## 4. QEngine → OpenAI

QEngine calls `POST https://api.openai.com/v1/responses` from the Express server. The provider adapter uses strict structured output, bounded output tokens, request abort propagation, and server-side credentials. The Gemini route is eligible for `auto` only when the Free Tier attestation and shared-key opt-in pass. Paid fallback to OpenAI is hard-disabled; with the default configuration, no provider is called unless a permitted Free Tier route has been deliberately enabled.

### Gemini SDK lifecycle and schema boundary

`server/geminiClient.ts` lazily creates and reuses separate generation and TTS SDK clients. The cache is scoped to the currently active `GEMINI_API_KEY`; a credential rotation replaces both clients on the next getter call. Client getters enforce the same provider cost gates, so a key in server secrets is not sufficient to activate inference. Module import remains safe when Gemini is absent.

Retry, cancellation, and streaming remain owned by the existing request pipeline in `server.ts` and `server/requestLifecycle.ts`: generation and refinement already use bounded transient retries and abort signals, generation already consumes Gemini's streaming API and emits SSE progress, and TTS already uses its dedicated v1beta client with retry/cancellation. The Gemini client module intentionally does not add a second retry/streaming implementation or duplicate the application pipeline.

Gemini structured schemas now constrain renderer dimension to the values the current generation and API response contracts actually preserve: `2D` and `3D`. Although UniversalGameDNA v1 can represent `2.5D`, the current game-generation pipeline narrows its persisted `GeneratedGame.dimension` to `2D | 3D`; 2.5D/isometric presentation must therefore be expressed through camera, genre, art direction, and gameplay descriptions until a deliberate end-to-end migration updates model schemas, persistence, UI, validation and API contracts together.

Run the focused client lifecycle tests with `npm run test:gemini-client`. The full repository build and planning/runtime test suites remain required for acceptance.

## 5. End-to-end acceptance boundary

The current server acceptance gate verifies a complete HTML document, mobile viewport metadata, inline JavaScript syntax, and rejects external/relative asset dependencies, remote stylesheets, active network APIs, and oversized artifacts. The agent generation response reports these checks as `validation.level=static-preflight`. This is a useful preflight, not proof that the generated game is fully playable or bug-free.

A release-grade playable acceptance pass must additionally:
1. Load the generated artifact in a real browser and capture page/runtime errors.
2. Verify the game reaches its playable state and that start, pause, restart, win/loss and scoring work where applicable.
3. Exercise touch/pointer input, keyboard input, portrait and landscape layouts, and small viewport widths.
4. Verify no horizontal overflow, controls remain reachable, and performance is acceptable on a representative Android device.
5. Test offline reload only when the game is packaged through the QEngine PWA/service-worker path; a standalone HTML file is not automatically an installed offline PWA.
6. Re-run desktop/mobile E2E and accessibility/performance checks against the exact release commit.

CI mocks provider generation and cannot verify actual OpenAI/Gemini credentials, billing, model availability, or the quality/playability of live model output. Physical Android device testing remains a separate gate. Native APK/AAB generation is out of scope for the current web-first phase.


## 6. MCP implementation (unhosted)

The standalone Streamable HTTP MCP bridge is implemented in `services/qengine-mcp/` using the official MCP TypeScript SDK. It exposes `qengine_health` and `qengine_generate_game`, with bearer authentication, hostname validation, bounded request/response sizes, upstream timeout, and in-process protocol tests using the official MCP client SDK.

The MCP bridge exposes only the two operations backed by the canonical Agent API: health and game generation. Its input schemas mirror `docs/QENGINE_AGENT_API_OPENAPI.yaml`; generation requests are not retried automatically because the API has no idempotency-key contract. Health checks use bounded retries for transient failures. Upstream response bodies are streamed with a hard byte ceiling. A dedicated MCP refinement tool is intentionally deferred until a versioned, authenticated refinement endpoint and its revision-conflict semantics are documented and covered by backend integration tests. The backend's existing browser-game refinement flow remains authoritative; the MCP adapter must not create a parallel refinement contract.\n\nThe headless QEngine Agent API has a dedicated `Dockerfile.agent`, so it can be packaged independently of Firebase browser configuration and the React UI. The MCP bridge has deterministic protocol/security tests and local-run instructions. No service has been deployed, no public URL exists, and no ChatGPT app is connected. `QENGINE_MCP_DEPLOYMENT.md` is retained only as a future optional reference; its hosting steps are not part of this delivery.


## 7. Per-user Gemini Free Tier (BYOK) — approved architecture and implementation gate

**Decision:** End-user game-generation requests must use the signed-in user's own Google AI Studio / Gemini Developer API key and Google Cloud project. QEngine must not silently consume the project owner's `GEMINI_API_KEY`, an OpenAI server key, or another user's credential for these requests. Firebase Google sign-in identifies the QEngine user; it does not itself grant Gemini API access.

**Important status distinction:** This section records the approved target architecture, not a claim that it is already implemented. The current runtime still uses the process-wide `GEMINI_API_KEY` getter in `server/geminiClient.ts`. The public game routes currently do not enforce Firebase ID-token authentication, and the current provider policy still supports server-side OpenAI/Gemini fallback. Do not advertise per-user BYOK as available until every acceptance gate below passes.

### Target trust and credential boundary

1. The browser signs the user in with the existing Firebase Authentication flow.
2. The browser obtains a Firebase ID token and sends it to the QEngine API as a Bearer token. The server verifies the token with Firebase Admin SDK and derives the UID only from the verified token; never trust a request-body UID.
3. A user connects a Gemini API key created in their own Google AI Studio / Google Cloud project. Google login alone is not Gemini API authorization.
4. Store only an authenticated, encrypted credential record keyed by Firebase UID in a server-controlled Firestore collection. Use authenticated encryption (AES-256-GCM with unique nonce and authentication tag), a versioned envelope, and a master encryption key held only in the backend secret manager. Never store plaintext keys in Firestore, browser storage, URLs, logs, analytics, crash reports, or generated game artifacts. Firestore client rules must deny all client reads/writes to this credential collection; only the trusted server Admin SDK may access it.
5. The backend decrypts the key only for the owning, authenticated request and passes it explicitly through request-scoped provider context. No mutable process-global active-user key or shared Gemini client may be used. If clients are cached, their identity must be isolated by a non-reversible credential fingerprint and bounded/evictable; never cache a raw key as a map key or log it.
6. A user can validate, replace, and revoke their own key. API responses expose only connection status and safe metadata, never the key or ciphertext.
7. Missing/invalid credentials fail closed with a clear connection-required response. There is no fallback to the project owner's key, another user's key, OpenAI, or paid provider for an end-user request.

### Canonical user-facing coverage

The same verified UID and request-scoped Gemini credential must be used by:
- `POST /api/games/generate`
- `POST /api/games/generate-stream` (including SSE errors and cancellation)
- `POST /api/games/refine`
- `POST /api/ai/assist`
- `POST /api/games/tts`
- any future user-facing endpoint that invokes Gemini or another paid/limited model.

Do not create a second generation pipeline. Keep `runGameGenerationPipeline`, the existing prompt/concept planning, quality presets, schemas, asset intake, validation, sanitization, progress events, retry policy, and cancellation lifecycle as the single authoritative workflow. Inject provider credentials at the request boundary only. Preserve the current game output contracts and renderer dimension contract (`2D | 3D`) unless a separate, fully tested migration explicitly changes them.

The machine-oriented Agent REST/MCP integration is a separate trust boundary. It must retain its existing bearer-token contract and must not accidentally inherit browser-user identity or user credentials. Document and test its provider policy independently; do not make its machine token a substitute for Firebase user authentication.

### Required backend configuration and operational prerequisites

Before enabling this feature in a deployment:
- Add and lock a compatible `firebase-admin` server dependency; initialize it once using Application Default Credentials or a securely injected service-account identity. Never commit service-account JSON.
- Configure the backend Firebase project ID and verify that it matches the browser Firebase project.
- Configure a high-entropy `QENGINE_CREDENTIAL_ENCRYPTION_KEY` in the hosting platform's secret manager. Validate its encoding/length at startup; fail closed if absent in production. Define key-version metadata and a tested rotation/re-encryption procedure before storing real user credentials.
- Provision Firestore server access and deploy explicit client-deny rules for the credential collection. Confirm that the server service identity has least-privilege access.
- Add per-UID request limits and concurrency limits using the existing shared rate-limit infrastructure where configured. Do not rely only on per-process maps for production multi-instance enforcement.
- Configure HTTPS, request-body/header size limits, origin policy, secret redaction, and operational alerts. Never log Authorization or Gemini key headers.
- Provide an account disconnect/revoke path and explain that deleting a QEngine-stored key does not revoke the key at Google; users must also revoke it in Google AI Studio if they want to invalidate it at source.

### Free-tier quota and privacy caveats

Gemini limits are applied at the Google Cloud project level and may include requests-per-minute, tokens-per-minute, and requests-per-day. A different API key in the same project does not create a separate quota pool. Users need separate projects for project-level isolation; even then, free-tier limits vary by model, account, region, and Google's current policy and are not guaranteed. QEngine must surface provider quota errors without retry storms or credential fallback.

Before key connection, disclose that Gemini unpaid-service terms may permit Google to use submitted prompts and outputs to improve products and may involve human review. Users should not submit confidential, sensitive, or personal data through the free tier. Link the current official [Gemini API rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [Gemini API billing](https://ai.google.dev/gemini-api/docs/billing), and [Gemini API terms](https://ai.google.dev/gemini-api/terms).

### Acceptance checklist — all required before marking implemented

- [ ] Firebase ID tokens are verified server-side; missing, malformed, expired, revoked (where revocation checking is enabled), or wrong-project tokens are rejected.
- [ ] The authenticated UID is derived only from the verified token.
- [ ] Credential create/read-status/replace/delete endpoints enforce owner isolation.
- [ ] Encryption/decryption, tamper detection, key versioning, rotation, and missing-master-key fail-closed behavior have tests.
- [ ] Concurrent requests from two users cannot share or overwrite Gemini clients or credentials.
- [ ] Generation, streaming, refinement, AI assist, TTS, optional grounding, and optional Godot embeddings all use the same request-scoped user's key.
- [ ] User-facing routes cannot fall back to server-wide Gemini/OpenAI credentials.
- [ ] Agent REST/MCP behavior remains isolated and its existing integration tests still pass.
- [ ] Provider 401/403, 429/RESOURCE_EXHAUSTED, 5xx, timeout, cancellation, and malformed output map to safe actionable errors.
- [ ] Per-UID shared rate limits and bounded concurrency are tested across two server instances.
- [ ] No key appears in logs, response bodies, client persistence, cache keys, telemetry, or generated artifacts.
- [ ] Existing prompt quality, game schema, planning, asset pipeline, HTML sanitization, static preflight, SSE progress, and game refinement regression suites pass unchanged.
- [ ] Exact-head CI passes; production configuration and live Gemini verification are recorded separately from mocked CI.

**Current implementation status: NOT IMPLEMENTED / BLOCKED pending the secure server identity, encrypted credential store, and end-to-end request-scoped integration.** The existing shared-key runtime must not be described as per-user BYOK. This is a bounded provider/authentication work unit; it does not reopen or repeat completed engine, asset, Mungil, mobile-runtime, or game-quality roadmap stages.


## 8. ChatGPT availability and Cloudflare Worker adapter — 2026-12-15

### ChatGPT plan boundary

- OpenAI's current [custom MCP connection guidance](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) states that custom MCP connections and full write/modify support are available to ChatGPT Business and Enterprise/Edu workspaces. The current Free account cannot create a private custom MCP connection from this ChatGPT session. This is a ChatGPT product-access boundary, not a Firebase connection failure or a QEngine backend error.
- A public plugin-directory route may be evaluated for Free-plan users, but it requires a separate submission, review, and approval path. A private MCP endpoint or a successful Cloudflare deployment does not make it available to Free users automatically.
- ChatGPT custom MCP setup is performed on the web. Do not promise setup or use from the Android ChatGPT app until OpenAI documents mobile support.

### Worker adapter implementation

- Added `services/qengine-mcp/src/worker.mjs` as a Cloudflare Workers `fetch(request, env)` adapter around the existing `createQEngineMcpHandler`. It does not duplicate MCP schemas, Agent API calls, generation logic, retry policy, or validation.
- The adapter enforces the configured exact host, validates origin syntax, checks the MCP bearer before protocol handling, rejects unsupported methods, caps declared request bodies at 4 MiB, strips the client bearer before handing the request to the MCP SDK, and returns a minimal non-cacheable `GET /healthz` response.
- A fresh stateless handler is created per MCP HTTP request and closed when its response stream completes, errors, or is cancelled. This avoids sharing protocol server state across Worker requests and avoids leaving handler resources open after streaming responses finish.
- Added `services/qengine-mcp/test/worker.test.mjs` covering the Worker entrypoint, health response, auth/host/origin rejection, body limit, missing configuration, response lifecycle cleanup, and an official MCP client initialize/tool-discovery/health call through the adapter.
- Added pinned `esbuild@0.28.2` and `npm run build:worker`. The build script bundles the Worker and rejects unresolved non-Node imports. The MCP workflow now runs the protocol/security tests, syntax-checks both Node and Worker entrypoints, builds the Worker bundle, and uploads the artifact for seven days.
- Exact implementation head at this checkpoint: `2400cc7f9eea0199adeca195c69e754b9ce314ae`. GitHub Actions run `49416371983` (MCP bridge install, security tests, and Worker bundle) completed successfully. Artifact: `qengine-mcp-worker-ce6b07101e215740f8ec4c16a51722933de301d6` (170,620 bytes as a ZIP archive; expires 2026-12-21).

### Deployment and security status

- The Worker adapter is source- and CI-verified, but it has not been deployed to Cloudflare and has not been tested against the live Workers runtime. Cloudflare's [Node.js compatibility guidance](https://developers.cloudflare.com/workers/runtime-apis/nodejs/) documents the default Node compatibility behavior for compatibility dates on or after 2026-08-04; the deployed Worker must still be smoke-tested with its actual bundle and bindings.
- The Cloudflare account connection was verified, but no QEngine Worker script existed in the account at inspection time. No public MCP URL or verified public Agent API origin is available yet.
- The existing `QENGINE_MCP_API_KEY` remains machine-to-machine authentication. It is not OAuth, does not identify a ChatGPT end user, and must not authorize a user's Gemini BYOK credential or project access.
- No ChatGPT tool connection, OAuth flow, per-user Gemini BYOK, project persistence, revision, or export tool is claimed as complete. The current Agent API still exposes only health and generate for MCP.
- No generation pipeline, prompt preset, Mungil/WASM, binary toolchain, game runtime, project roadmap, or accepted prior milestone was rewritten by this adapter.

### Remaining gates

1. Verify and provision a public HTTPS Agent API origin and separate server-only bearer secrets.
2. Deploy the built Worker with the exact hostname, secret bindings, a compatibility date on or after 2026-08-04, and a rollback target; run a live MCP handshake and upstream health smoke test.
3. Implement the approved user OAuth/Firebase identity and encrypted per-user Gemini BYOK architecture before exposing end-user write tools.
4. Add versioned project lifecycle REST contracts and MCP tools only after canonical project storage, revision conflicts, idempotency, and ownership are tested.
5. Determine whether a public plugin-directory submission is feasible for Free-plan access; do not claim availability before approval.
6. Run exact-final-head CI, browser gameplay acceptance, and representative low-end Android device testing.


### Follow-up verification and backend source audit — 2026-12-15

- Exact checkpoint: `c66894a2ba3fbff70b445793691b09a2c83a6e7e`. MCP workflow run `49416591498` completed successfully: 21 tests passed, 0 failed; Node/Worker syntax checks passed; Worker bundle completed and artifact upload succeeded.
- Bundle output: `services/qengine-mcp/dist/worker.mjs`, 960,055 bytes. The build reports only one external Node built-in: `node:crypto`. Artifact `qengine-mcp-worker-c66894a2ba3fbff70b445793691b09a2c83a6e7e`, ID `16820900971`, archive size 170,620 bytes, seven-day retention.
- Source audit confirmed the existing Firebase client sign-in flow in `src/firebase.ts` and canonical game storage in `src/lib/gameRepository.ts` at `games/{gameId}`, with owner UID, project ID, HTML and Godot fields. Firestore rules are default-deny outside the explicitly allowed game/score/settings paths. Future ChatGPT project operations must reuse this game/project identity and persistence model; do not introduce a second project database.
- The current `/api/agent/health` and `/api/agent/generate` endpoints use only the machine bearer guard `requireAgentAuth`. The existing browser `/api/games/refine` route is not an Agent API/MCP route and is not authenticated as a Firebase user. The server-side Firebase Admin verifier and `firebase-admin` dependency are absent; no encrypted per-user Gemini credential vault exists. The existing process-wide Gemini key path remains a blocker for safe multi-user ChatGPT generation.
- The game repository currently updates a single `games/{gameId}` document; immutable revision history is not yet implemented. A future revision feature must define version conflict/idempotency semantics and use the canonical game repository rather than silently overwriting history.
- No Worker deployment, public Agent API URL, production secrets, OAuth connection, or ChatGPT tool connection is claimed. The current user's Free plan cannot create a private custom MCP connection; a public plugin listing remains a separate review/approval route.
- The source audit did not change the generation pipeline, provider fallback behavior, Firebase rules, game repository, prompt presets, Mungil/WASM, binary toolchain, or any accepted roadmap stage.

## Optional frontier critic/repair pass

The canonical `runGameGenerationPipeline` supports one additional, bounded model review pass after the initial structured response. Set `QENGINE_AI_REFINE_PASSES=1` to enable; leave it at `0` (default) to avoid extra inference latency and provider quota consumption. Only `0` and `1` are valid. The pass uses the already-authorized Gemini/OpenAI route and current structured response schema—there is no parallel router. It reviews the existing game candidate against the original prompt and creative-variation constraints, then returns a complete schema-conforming candidate. QEngine accepts it only after payload validation and HTML preflight; otherwise it retains the first valid result. Request abort and the existing retry policy are propagated.

This is an optional LLM critic/repair pass, not an autonomous agent that executes code. It does not prove compilation, gameplay correctness, visual quality, security or device performance. Exact-head CI, Godot/compiler checks, browser E2E, live provider verification and physical-device acceptance remain independent gates. The additional pass may consume additional requests/tokens; it must not be silently enabled for users whose provider/quota policy does not allow it.


## 8. Zero-provider-fee enforcement

QEngine's current policy is stricter than a default-off paid opt-in: `isPaidAiProviderAllowed()` is hard-coded to return false. Setting a legacy `AI_ALLOW_PAID_PROVIDER=true` value cannot enable OpenAI or paid Gemini inference. The obsolete variable is removed from `.env.example`; OpenAI remains an inactive adapter for compatibility/testing and is not a selectable generation path.

Online Gemini requests are permitted only when the operator has confirmed that the exact Google AI Studio project is on Free Tier with billing unlinked and has deliberately enabled the shared Free Tier key. This is an operator attestation, not a billing API guarantee. If the project has billing attached, do not enable the Free Tier attestation. Per-user Gemini BYOK is still not implemented. When no permitted Free Tier route is configured, use the offline procedural/local-model path; do not silently fall back to paid inference.

The zero-fee policy covers AI-provider inference fees. It cannot eliminate internet access, electricity, local compute, storage, model download bandwidth, or third-party hosting costs.
