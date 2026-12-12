# Build stage
FROM node:24-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN apk add --no-cache python3 make g++ && npm ci

COPY . .
# tsc, vitest, ts-node-dev are build/test tools: the image runs only dist/ with the runtime dependencies
RUN npm run build && npm prune --omit=dev

# Production stage
FROM node:24-alpine AS production

WORKDIR /app

RUN addgroup -g 1001 -S nodejs && \
    adduser -S appuser -u 1001

COPY --from=builder --chown=appuser:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=appuser:nodejs /app/package*.json ./
COPY --from=builder --chown=appuser:nodejs /app/dist ./dist

USER appuser

CMD ["node", "dist/index.js"]
