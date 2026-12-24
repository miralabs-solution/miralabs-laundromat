# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@12.21.0 --activate

# ---------------------------------------------------------------------------
# 1. Dependencies stage
# ---------------------------------------------------------------------------
FROM base AS deps
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web/package.json ./apps/web/package.json
COPY packages/kernel/package.json ./packages/kernel/package.json
COPY packages/ports/package.json ./packages/ports/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY packages/adapters/auth-supabase/package.json ./packages/adapters/auth-supabase/package.json
COPY packages/adapters/storage-supabase/package.json ./packages/adapters/storage-supabase/package.json
COPY packages/adapters/notify-telegram/package.json ./packages/adapters/notify-telegram/package.json
COPY packages/adapters/eventbus-memory/package.json ./packages/adapters/eventbus-memory/package.json
COPY packages/modules/mod-org/package.json ./packages/modules/mod-org/package.json
COPY packages/modules/mod-asset/package.json ./packages/modules/mod-asset/package.json
COPY packages/modules/mod-ops/package.json ./packages/modules/mod-ops/package.json
COPY packages/modules/mod-finance/package.json ./packages/modules/mod-finance/package.json
COPY packages/modules/mod-docs/package.json ./packages/modules/mod-docs/package.json

RUN pnpm install --frozen-lockfile

# ---------------------------------------------------------------------------
# 2. Builder stage
# ---------------------------------------------------------------------------
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ARG NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_TELEMETRY_DISABLED=1

RUN pnpm --filter @laundro/web build

# ---------------------------------------------------------------------------
# 3. Production Runner (Ubuntu self-hosted UAT & GCP Cloud Run compatible)
# ---------------------------------------------------------------------------
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/web/.next/static ./apps/web/.next/static

USER nextjs
EXPOSE 3000

CMD ["node", "apps/web/server.js"]
