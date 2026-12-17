# Build stage
FROM node:24-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Build-time public env vars
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SITE_HOSTS
ENV NEXT_PUBLIC_SITE_HOSTS=$NEXT_PUBLIC_SITE_HOSTS
ARG NEXT_PUBLIC_PARTNERS_EMAIL
ENV NEXT_PUBLIC_PARTNERS_EMAIL=$NEXT_PUBLIC_PARTNERS_EMAIL
ARG NEXT_PUBLIC_PARTNERS_TELEGRAM
ENV NEXT_PUBLIC_PARTNERS_TELEGRAM=$NEXT_PUBLIC_PARTNERS_TELEGRAM
ARG NEXT_PUBLIC_GA_ID
ENV NEXT_PUBLIC_GA_ID=$NEXT_PUBLIC_GA_ID

RUN npm run build

# Production stage — uses Next.js standalone output
FROM node:24-alpine AS production

WORKDIR /app

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nextjs -u 1001

# Next.js standalone bundles everything needed, including sharp for next/image:
# the output tracer copies sharp + its installed @img/* binaries (linuxmusl, from
# `npm ci` above on the same alpine base), so builder and runtime must share libc/arch.
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

CMD ["node", "server.js"]
