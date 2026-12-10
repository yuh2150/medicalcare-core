FROM node:24.23.0-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN MONGOMS_DISABLE_POSTINSTALL=true npm ci
COPY . .
RUN npm run build && npm prune --omit=dev
FROM node:24.23.0-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/package*.json ./
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]
