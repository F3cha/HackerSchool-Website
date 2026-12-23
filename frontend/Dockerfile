# Stage 1 - BUILD
ARG NODE_VERSION=24.14.0-alpine
FROM node:${NODE_VERSION} AS builder
WORKDIR /app

# Dependencies first, so they stay cached when only the source changes
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

COPY . .
RUN npm run build


# Stage 2 - RUN: nginx serves the app and proxies /api and /files to the backend
FROM nginx:stable-alpine AS runner

ENV BACKEND_URL=http://backend:8080

# The nginx image fills in ${BACKEND_URL} when the container starts
COPY default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
