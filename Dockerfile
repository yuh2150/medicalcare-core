# syntax=docker/dockerfile:1
FROM node:24.23.0-bookworm-slim AS dependencies
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm MONGOMS_DISABLE_POSTINSTALL=true npm ci --no-audit --no-fund \
    && chown node:node /app

FROM dependencies AS development
COPY --chown=node:node . .
USER node
EXPOSE 4000
CMD ["npm", "run", "start:dev"]

FROM dependencies AS build
COPY . .
RUN npm run build && npm prune --omit=dev
FROM node:24.23.0-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/package*.json ./
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
    CMD node -e 'fetch("http://127.0.0.1:"+(process.env.PORT||4000)+"/api/v1/health/ready").then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))'
CMD ["node", "dist/main.js"]
