# QEngine AI Provider and ChatGPT Integration

**Status:** repository implementation and deterministic CI verification complete for this phase. No hosting, deployment, production-secret setup, or live provider calls are part of this delivery; those remain owner-managed follow-up work.

## 1. Provider routing

QEngine owns the generation contract and validation. Providers return structured JSON; they do not control routing, file access, browser execution, or acceptance policy.

| `AI_PROVIDER` | Browser game generation/refinement | Fallback |
|---|---|---|
| `auto` (default) | OpenAI first when configured; otherwise Gemini | Gemini is tried after OpenAI generation/refinement failure when its key is configured |
| `openai` | OpenAI Responses API | No silent provider switch |
| `gemini` | Gemini | No silent provider switch |

Server secrets:
- `OPENAI_API_KEY`: OpenAI API Platform key; separate from a ChatGPT subscription.
- `OPENAI_MODEL`: optional model override; default `gpt-6.2-sol`.
- `OPENAI_MAX_OUTPUT_TOKENS`: bounded to 1,024–64,000; invalid values use the safe default.
- `GEMINI_API_KEY`: optional provider credential.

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

QEngine calls `POST https://api.openai.com/v1/responses` from the Express server. The provider adapter uses strict structured output, bounded output tokens, request abort propagation, and server-side credentials. The existing Gemini route remains available as the automatic fallback when OpenAI is configured; when OpenAI is absent, `auto` uses Gemini.

### Gemini SDK lifecycle and schema boundary

`server/geminiClient.ts` lazily creates and reuses separate generation and TTS SDK clients. The cache is scoped to the currently active `GEMINI_API_KEY`; a credential rotation replaces both clients on the next getter call. Module import remains safe when Gemini is absent, which is required for OpenAI-only deployments.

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
