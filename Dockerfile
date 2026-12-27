FROM oven/bun:1 AS build
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

# Firebase web configuration is public client configuration, not a server secret.
# Render passes service environment variables as Docker build args.
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_APP_ID
ARG VITE_FIREBASE_STORAGE_BUCKET
ARG VITE_FIREBASE_MESSAGING_SENDER_ID
ARG VITE_FIREBASE_DATABASE_ID
ARG VITE_QENGINE_API_BASE_URL
ARG VITE_QENGINE_REQUIRE_USER_AUTH
ARG VITE_LOCAL_AI_MODE
ARG VITE_LOCAL_DIFFUSION_URL
ARG VITE_LOCAL_DIFFUSION_DEFAULT_STEPS
ARG VITE_LOCAL_DIFFUSION_MAX_SIZE
ARG VITE_LOCAL_AI_MEMORY_ENABLED
ENV VITE_FIREBASE_API_KEY=${VITE_FIREBASE_API_KEY}
ENV VITE_FIREBASE_AUTH_DOMAIN=${VITE_FIREBASE_AUTH_DOMAIN}
ENV VITE_FIREBASE_PROJECT_ID=${VITE_FIREBASE_PROJECT_ID}
ENV VITE_FIREBASE_APP_ID=${VITE_FIREBASE_APP_ID}
ENV VITE_FIREBASE_STORAGE_BUCKET=${VITE_FIREBASE_STORAGE_BUCKET}
ENV VITE_FIREBASE_MESSAGING_SENDER_ID=${VITE_FIREBASE_MESSAGING_SENDER_ID}
ENV VITE_FIREBASE_DATABASE_ID=${VITE_FIREBASE_DATABASE_ID}
ENV VITE_QENGINE_API_BASE_URL=${VITE_QENGINE_API_BASE_URL}
ENV VITE_QENGINE_REQUIRE_USER_AUTH=${VITE_QENGINE_REQUIRE_USER_AUTH}
ENV VITE_LOCAL_AI_MODE=${VITE_LOCAL_AI_MODE}
ENV VITE_LOCAL_DIFFUSION_URL=${VITE_LOCAL_DIFFUSION_URL}
ENV VITE_LOCAL_DIFFUSION_DEFAULT_STEPS=${VITE_LOCAL_DIFFUSION_DEFAULT_STEPS}
ENV VITE_LOCAL_DIFFUSION_MAX_SIZE=${VITE_LOCAL_DIFFUSION_MAX_SIZE}
ENV VITE_LOCAL_AI_MEMORY_ENABLED=${VITE_LOCAL_AI_MEMORY_ENABLED}

RUN bun run build

FROM oven/bun:1 AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY --from=build --chown=bun:bun /app/node_modules ./node_modules
COPY --from=build --chown=bun:bun /app/package.json ./package.json
COPY --from=build --chown=bun:bun /app/server.ts ./server.ts
COPY --from=build --chown=bun:bun /app/server ./server
# Runtime API modules now import these shared engine/asset contracts.
COPY --from=build --chown=bun:bun /app/src/lib ./src/lib
COPY --from=build --chown=bun:bun /app/src/data ./src/data
COPY --from=build --chown=bun:bun /app/src/types ./src/types
COPY --from=build --chown=bun:bun /app/engine/godot ./engine/godot
COPY --from=build --chown=bun:bun /app/dist ./dist

USER bun
EXPOSE 3000
CMD ["bun", "server.ts"]
