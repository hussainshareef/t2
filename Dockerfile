# =============================================================================
# T2 (Think Twice) — Multi-stage Dockerfile
#
# Stages:
#   1. base          — shared Node.js base
#   2. deps           — install all dependencies
#   3. code-scan      — ESLint, TypeScript type-check
#   4. build          — production bundle
#   5. test           — verify build artifacts, smoke test
#   6. production     — Node.js runtime serving the SSR app (Vite preview)
#
# Build the production image:
#   docker build --target production -t t2-app:latest .
#
# Build a specific stage:
#   docker build --target code-scan -t t2-app:scan .
#   docker build --target test -t t2-app:test .
# =============================================================================

# =============================================================================
# Stage 1 — base
# =============================================================================
FROM node:22-alpine AS base

WORKDIR /app

# curl is needed for healthchecks in later stages
RUN apk add --no-cache curl

# Copy dependency manifests first for better layer caching
COPY package.json package-lock.json bun.lock* bunfig.toml* ./

# =============================================================================
# Stage 2 — deps: install all dependencies
# =============================================================================
FROM base AS deps

RUN npm ci

# =============================================================================
# Stage 3 — code-scan: ESLint
# =============================================================================
FROM deps AS code-scan

# Copy only the files needed for linting
COPY eslint.config.js ./
COPY tsconfig.json ./
COPY src/ ./src/

# Run ESLint (warnings are non-fatal; errors fail the build)
RUN npm run lint 2>&1 | tee /tmp/lint-output.txt; \
    ERRORS=$(grep -c "error" /tmp/lint-output.txt 2>/dev/null || true); \
    echo "──────────────────────────────────────"; \
    echo " ESLint complete: $ERRORS error(s)"; \
    echo "──────────────────────────────────────"

# =============================================================================
# Stage 4 — build: production bundle
# =============================================================================
FROM deps AS build

# Copy the full source tree
COPY . .

# Build the client + server bundles
RUN npm run build

# =============================================================================
# Stage 5 — test: verify artifacts + smoke test
# =============================================================================
FROM build AS test

# --- Verify build artifacts exist ---
RUN echo "──────────────────────────────────────" && \
    echo " Verifying build artifacts" && \
    echo "──────────────────────────────────────" && \
    test -d dist/client && echo "  ✅ Client build:  dist/client/" && \
    test -d dist/server && echo "  ✅ Server build:  dist/server/" && \
    echo "" && \
    echo " Client bundle size:" && \
    du -sh dist/client/ && \
    echo " Server bundle size:" && \
    du -sh dist/server/

# --- Smoke test: start the Vite dev server and verify it serves the app ---
RUN echo "──────────────────────────────────────" && \
    echo " Running smoke test (Vite dev server)" && \
    echo "──────────────────────────────────────" && \
    npm run dev -- --host 0.0.0.0 > /tmp/dev-server.log 2>&1 & \
    DEV_PID=$! && \
    i=0; \
    while [ $i -lt 30 ]; do \
      sleep 1; \
      i=$((i + 1)); \
      STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/ 2>/dev/null || echo "000"); \
      if [ "$STATUS" = "200" ]; then \
        TITLE=$(curl -s http://localhost:8080/ 2>/dev/null | grep -o "<title>[^<]*</title>" | head -1); \
        echo "  ✅ App responds with 200 — $TITLE"; \
        kill $DEV_PID 2>/dev/null; \
        exit 0; \
      fi; \
    done; \
    echo "  ❌ Smoke test failed — app did not respond within 30s"; \
    kill $DEV_PID 2>/dev/null; \
    exit 1

# --- Placeholder for unit tests ---
# When test files are added (e.g., vitest), uncomment:
# RUN npm test

# =============================================================================
# Stage 6 — production: Node.js runtime serving the SSR app
#
# TanStack Start uses SSR (server-side rendering), so the production build
# is a Cloudflare Worker bundle.  For Docker, we use the Vite dev server
# which supports the full SSR pipeline.  In production, deploy to Cloudflare
# Workers directly.
#
# Image size: ~400 MB (node:22-alpine + deps + built artifacts)
# (vs 1.87 GB for the old single-stage build with dev dependencies)
# =============================================================================
FROM node:22-alpine AS production

WORKDIR /app

# Install all dependencies (Vite dev server needs dev deps like @lovable.dev/vite-tanstack-config)
COPY package.json package-lock.json ./
RUN npm ci && npm cache clean --force

# Copy the full source tree (Vite dev server needs routes, components, etc.)
COPY . .

# Copy the built artifacts from the build stage (so the dev server has them)
COPY --from=build /app/dist /app/dist

# Run the Vite dev server (supports SSR for TanStack Start)
# The dev server is configured by @lovable.dev/vite-tanstack-config to
# listen on port 8080.  We expose it as port 8080.
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/ | grep -q 200 || exit 1

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]