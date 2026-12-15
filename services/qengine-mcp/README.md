# QEngine MCP bridge

A stateless Streamable HTTP MCP service that exposes the secured QEngine Agent REST API to MCP clients. It uses the official `@modelcontextprotocol/server` SDK and does not reimplement the MCP protocol or game-generation pipeline.

## Current tools and contract

- `qengine_health`: reads QEngine provider readiness through `GET /api/agent/health`.
- `qengine_generate_game`: generates a self-contained HTML5 game through `POST /api/agent/generate`.

The generation tool returns the full HTML source and QEngine's static-preflight report. Static preflight is not browser runtime, gameplay, or physical-device acceptance. The MCP schema mirrors `docs/QENGINE_AGENT_API_OPENAPI.yaml`; unsupported fields are rejected rather than silently forwarded.

**Not yet exposed:** project persistence, project listing, refinement, revision history, and export/download. The current Agent REST API does not define those operations. Do not advertise a refine tool or imply that generated source is persisted by this stateless bridge. The existing QEngine refinement pipeline remains owned by the backend.

## Entry points

- `src/server.mjs`: Node 22 HTTP entrypoint for local development and Node-compatible hosting.
- `src/worker.mjs`: Cloudflare Workers-compatible `fetch(request, env)` adapter around the same canonical MCP handler. It does not duplicate tool schemas or upstream API logic.
- Both entrypoints expose `/mcp` and a minimal `GET /healthz`.

The Worker adapter has Node-based protocol/security tests and a CI bundle step. These tests and the bundle do not prove a deployed Cloudflare runtime or a production endpoint. A real Worker deployment and live MCP handshake remain separate acceptance gates.

## Required server environment

- `QENGINE_API_BASE_URL`: public HTTPS origin of the QEngine backend, without a path.
- `QENGINE_AGENT_API_KEY`: server-only bearer secret configured on the QEngine backend.
- `QENGINE_MCP_API_KEY`: separate random bearer secret for MCP clients; at least 32 characters.
- `MCP_ALLOWED_HOST`: exact public hostname assigned to the MCP service.
- `PORT`: supplied by a Node hosting platform; not required by the Worker fetch entrypoint.

Never commit these secrets or expose them through browser variables. The MCP secret and upstream QEngine secret must be different values.

**Security boundary:** the current bearer contract is machine-to-machine authentication, not end-user identity. It must not be treated as a user's Firebase identity or as authorization to use a user's Gemini key. A ChatGPT-facing multi-user deployment requires the separately documented OAuth/Firebase identity and Gemini BYOK work before write-capable user tools are enabled.

## Local Node run

```sh
cd services/qengine-mcp
npm install
QENGINE_API_BASE_URL=https://your-qengine-host.example \
QENGINE_AGENT_API_KEY='replace-with-a-random-secret-of-at-least-32-characters' \
QENGINE_MCP_API_KEY='use-a-different-random-secret-of-at-least-32-characters' \
MCP_ALLOWED_HOST=localhost \
PORT=10000 npm start
```

The MCP endpoint is `http://localhost:10000/mcp`; the health endpoint is `http://localhost:10000/healthz`.

## Build the Cloudflare Worker bundle

```sh
cd services/qengine-mcp
npm install
npm run build:worker
```

The bundle is written to `dist/worker.mjs`. The build pins esbuild and rejects unresolved non-Node imports. GitHub Actions runs this build and uploads a seven-day artifact named `qengine-mcp-worker-<commit-sha>`. External Node built-ins are reported in the build log and must be supported by the deployed Workers compatibility date.

## Cloudflare Workers deployment status

Cloudflare is the preferred edge-hosting candidate for the MCP adapter. The Cloudflare account connection is available, but no QEngine Worker was deployed at the time this document was updated. A verified public QEngine Agent API origin is also not yet configured.

Before deployment:

1. Verify the Cloudflare plan limits and confirm the chosen deployment path.
2. Use the CI-built `dist/worker.mjs` artifact; do not upload the unbundled source tree as if it were a self-contained Worker.
3. Configure server-only secret bindings for `QENGINE_AGENT_API_KEY` and `QENGINE_MCP_API_KEY`, plus the public HTTPS `QENGINE_API_BASE_URL` and exact `MCP_ALLOWED_HOST`.
4. Set the Worker compatibility date to `2026-08-04` or later for the current default Node.js compatibility behavior, then verify every external Node built-in reported by the bundle against Cloudflare's [Node.js compatibility documentation](https://developers.cloudflare.com/workers/runtime-apis/nodejs/).
5. Verify `GET /healthz`, MCP initialize, tool discovery, authentication rejection, upstream health, response streaming, and timeout behavior against the deployed Worker.
6. Record the deployed URL, exact version/commit, and rollback target.

The Worker is only the MCP edge. It does not host or replace the existing Node Agent API. Do not deploy until `QENGINE_API_BASE_URL` is a verified HTTPS origin and both bearer secrets are provisioned in a secret manager. Do not put secrets in source, GitHub Variables, prompts, or ChatGPT messages.

A successful Worker deployment does not by itself connect ChatGPT. The ChatGPT app connection and tool scan must be completed and verified separately. Custom MCP connection availability is plan-dependent; public plugin-directory distribution requires its own submission and review and is not guaranteed.

## Render Node deployment (alternative)

Create a Node web service from this repository and branch. Set the root directory to `services/qengine-mcp`, build command to `npm install --omit=dev --no-audit --no-fund`, and start command to `npm start`. Configure the required server environment values in the hosting platform's secret settings.

After the platform assigns the hostname, set `MCP_ALLOWED_HOST` to that exact hostname and redeploy. Configure `QENGINE_API_BASE_URL` to the separately deployed QEngine backend HTTPS origin. The MCP bridge cannot generate games until that backend is reachable and its `QENGINE_AGENT_API_KEY` is configured.

## Security and limits

- Bearer authentication is checked before any MCP protocol request.
- Host header must exactly match the configured service hostname.
- Origin values are syntax-checked; cross-origin remote MCP clients are supported.
- MCP request bodies are capped at 4 MiB; upstream responses are streamed and capped at 2 MiB before decoding.
- Health GET requests may retry twice for transient failures; generation POST requests are never automatically retried, avoiding duplicate generation without an idempotency contract.
- Upstream redirects are rejected; the upstream base URL must be an HTTPS origin (HTTP is permitted only for localhost development).
- Logs contain allowlisted operational metadata only, never prompts, credentials, response bodies, or raw upstream error messages.
- Generation calls have a 120-second timeout.
- The service does not log prompts, bearer tokens, or generated HTML.
- The MCP bridge is stateless; no game source is persisted by this service.
