# syntax=docker/dockerfile:1
# Inventory Service (TypeScript + NestJS). Contexto de build: services/inventory.
FROM node:24.12-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,id=npm,target=/root/.npm npm ci --no-audit --no-fund
COPY tsconfig.json tsconfig.build.json ./
COPY src/ src/
# Las pruebas corren en CI y con `npm test`; la imagen solo compila.
RUN npm run build && npm prune --omit=dev

FROM node:24.12-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY package.json ./
COPY migrations/ migrations/
USER node
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=60s --retries=6 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/health"]
CMD ["node", "dist/api/main.js"]
