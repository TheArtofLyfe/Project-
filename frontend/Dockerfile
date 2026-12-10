# ---------------------------------------------------------------------------
# Dependencies: cached independently of the source files.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS deps

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---------------------------------------------------------------------------
# Development: Vite dev server with hot module replacement. The source is
# bind-mounted by docker-compose.dev.yml.
# ---------------------------------------------------------------------------
FROM deps AS dev

ENV VITE_USE_POLLING=true
EXPOSE 5173
CMD ["npm", "run", "dev"]

# ---------------------------------------------------------------------------
# Build: `VITE_*` values are compile-time, so the API URL arrives as a build arg.
# ---------------------------------------------------------------------------
FROM deps AS build

ARG VITE_API_BASE_URL=http://localhost:8000
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

COPY . .
RUN npm run build

# ---------------------------------------------------------------------------
# Production: static assets served by nginx with an SPA fallback.
# ---------------------------------------------------------------------------
FROM nginx:1.27-alpine AS prod

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx-security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

# 127.0.0.1, not localhost: nginx listens on IPv4 only, and localhost resolves
# to ::1 first inside the container.
HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
    CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
