# --- Build the static site ---
FROM node:22.22-alpine3.24 AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# Same-origin path; Caddy proxies /api/* to the backend container.
ARG VITE_API_URL=/api/recognize
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# --- Serve it with Caddy (static files + /api proxy + HTTPS) ---
FROM caddy:2.11-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
