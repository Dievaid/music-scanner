# --- Build the static site ---
FROM node:22.22-alpine3.24 AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# URL prefix the app is served under ("/" or e.g. "/audio/"; must start and end with "/").
ARG BASE_PATH=/
# Same-origin path; Caddy proxies <BASE_PATH>api/* to the backend container.
ARG VITE_API_URL=${BASE_PATH}api/recognize
ENV BASE_PATH=$BASE_PATH VITE_API_URL=$VITE_API_URL
RUN case "$BASE_PATH" in /|/*/) ;; *) echo "BASE_PATH must start and end with '/', got '$BASE_PATH'" >&2; exit 1;; esac
RUN npm run build

# --- Serve it with Caddy (static files + /api proxy + HTTPS) ---
FROM caddy:2.11-alpine
ARG BASE_PATH=/
ENV BASE_PATH=$BASE_PATH
COPY Caddyfile /etc/caddy/Caddyfile
# Files live under the prefix (e.g. /srv/audio/), so Caddy serves /audio/... without rewriting.
COPY --from=build /app/dist /srv${BASE_PATH}
