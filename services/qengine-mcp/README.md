# QEngine MCP bridge

A standalone, stateless Streamable HTTP MCP service that exposes the secured QEngine Agent REST API to ChatGPT and other MCP clients. It uses the official `@modelcontextprotocol/server` SDK; it does not reimplement the MCP protocol.

## Tools

- `qengine_health`: reads QEngine provider readiness through `GET /api/agent/health`.
- `qengine_generate_game`: generates a self-contained HTML5 game through `POST /api/agent/generate`.

The generation tool returns the full HTML source and QEngine's static-preflight report. Static preflight is not browser runtime, gameplay, or physical-device acceptance. The MCP schema intentionally mirrors the canonical OpenAPI request contract; unsupported fields are rejected rather than silently forwarded. Refinement is not exposed as an MCP tool because the current Agent REST API does not define a refinement endpoint. The existing QEngine refinement pipeline remains owned by the backend.

## Required environment

- `QENGINE_API_BASE_URL`: public HTTPS origin of the QEngine backend, without a path.
- `QENGINE_AGENT_API_KEY`: same server-only bearer secret configured on the QEngine backend.
- `QENGINE_MCP_API_KEY`: separate random bearer secret for MCP clients; at least 32 characters.
- `MCP_ALLOWED_HOST`: exact public hostname assigned to this MCP service (for Render, use the service's `onrender.com` hostname). Render's `RENDER_EXTERNAL_HOSTNAME` is accepted as a fallback.
- `PORT`: supplied by the hosting platform.

Never commit these secrets or expose them through browser variables. The MCP secret and upstream QEngine secret must be different values.

## Local run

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

## Render deployment

Create a Node web service from this repository and branch. Set the root directory to `services/qengine-mcp`, build command to `npm install --omit=dev --no-audit --no-fund`, and start command to `npm start`. Use the Free plan for initial integration testing only. Configure the four environment values in Render's secret/environment settings. Do not put secret values in the repository or in ChatGPT messages.

After Render assigns the hostname, set `MCP_ALLOWED_HOST` to that exact hostname and redeploy. Configure `QENGINE_API_BASE_URL` to the separately deployed QEngine backend HTTPS origin. The MCP bridge cannot generate games until that backend is reachable and has its `QENGINE_AGENT_API_KEY` configured.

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
- This is a stateless bridge; no game source is persisted by this service.
