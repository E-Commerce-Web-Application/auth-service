# Build Stage
FROM node:22-slim AS builder

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

RUN npm run build


# Dependencies Stage (Production only)
FROM node:22-slim AS prod-deps

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev && npm cache clean --force


# Runtime Stage
FROM node:22-slim

WORKDIR /app

RUN groupadd -g 1001 nodejs && \
    useradd -m -u 1001 -g nodejs nodejs

ENV NODE_ENV=production

COPY --chown=nodejs:nodejs --from=prod-deps /app/node_modules ./node_modules

COPY --chown=nodejs:nodejs --from=builder /app/dist ./dist
COPY --chown=nodejs:nodejs package*.json ./

RUN mkdir -p /app/logs && chown -R nodejs:nodejs /app

USER nodejs

EXPOSE 5005

CMD ["node", "dist/app/index.js"]