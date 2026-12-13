# QEngine MCP and headless API — optional future deployment reference

> **Not part of the current delivery.** No hosting target has been selected or provisioned. Do not follow these steps unless the repository owner later explicitly chooses Render or another host. This document is retained as a technical reference only.


**Purpose:** connect ChatGPT to the QEngine game-generation backend through a secured, stateless Streamable HTTP MCP bridge. This deployment is separate from the QEngine browser UI and does not require Firebase browser credentials.

## Optional Render example (not approved or executed)

Use two Render Web Services in the same workspace and region. Select the **Free** compute plan for both during integration testing. Do not upgrade automatically.

### 1. QEngine Agent API

- Repository: `https://github.com/bowoheru37-crypto/QEngine`
- Branch: `feat/mungil-engine-headless-integration`
- Runtime: Docker
- Dockerfile: `./Dockerfile.agent`
- Docker context: repository root
- Region: Singapore
- Health endpoint: `/api/health`

Required runtime environment:
- `QENGINE_AGENT_API_KEY`: random secret of at least 32 characters.
- `AI_PROVIDER=auto`.
- `REQUIRE_SHARED_RATE_LIMIT=false` only for the single-instance Free integration test. This keeps the existing process-local limiter; it is not the recommended horizontally scaled production configuration.

For actual generation, configure at least one server-side provider credential:
- `OPENAI_API_KEY` for OpenAI Responses API, or
- `GEMINI_API_KEY` for Gemini.

Keep provider credentials in Render's Environment/Secrets settings. Do not pass them as Docker build arguments, commit them, or place them in browser variables. A ChatGPT subscription is not an OpenAI API key.

After deployment, copy the service's HTTPS origin, for example `https://qengine-agent-api.onrender.com`.

### 2. QEngine MCP Bridge

- Repository: same QEngine repository and branch.
- Runtime: Node.
- Build command: `cd services/qengine-mcp && npm install --omit=dev --no-audit --no-fund`.
- Start command: `cd services/qengine-mcp && npm start`.
- Region: Singapore.
- Health endpoint: `/healthz`.
- MCP endpoint: `/mcp`.

Required environment:
- `QENGINE_API_BASE_URL`: the Agent API HTTPS origin from service 1, with no path.
- `QENGINE_AGENT_API_KEY`: the exact same secret configured on service 1.
- `QENGINE_MCP_API_KEY`: a second, different random secret of at least 32 characters.
- `MCP_ALLOWED_HOST`: optional when Render's `RENDER_EXTERNAL_HOSTNAME` is available; the service reads that Render-provided hostname as a fallback.

The MCP service must not start until all three required values are configured. The two bearer secrets must be different.

## ChatGPT connection

Once the MCP service is live, configure a private ChatGPT plugin/app with:
- Streamable HTTP endpoint: `https://<MCP-service-hostname>/mcp`
- Authentication: Bearer token using `QENGINE_MCP_API_KEY`.

The app exposes `qengine_health` and `qengine_generate_game`. The generation tool returns self-contained HTML5 source and a static-preflight report. Browser runtime, gameplay, and physical Android-device verification remain separate acceptance checks.

## Free-plan limitations

Render Free services spin down after 15 minutes without inbound traffic and take about a minute to wake. Free instances share the workspace's 750 monthly instance-hour allowance and have ephemeral local storage. Treat this as an integration/test deployment, not a production availability guarantee. Do not upgrade to a paid plan without separate explicit approval.

Official references:
- [Render Web Services](https://render.com/docs/web-services)
- [Render Free instances and limits](https://render.com/docs/free)
- [Render environment variables and secrets](https://render.com/docs/configure-environment-variables)
- [Render default environment variables](https://render.com/docs/environment-variables)
- [MCP TypeScript SDK HTTP serving](https://ts.sdk.modelcontextprotocol.io/v2/serving/http)
