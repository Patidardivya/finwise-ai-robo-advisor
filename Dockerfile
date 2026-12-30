FROM node:24.13.0-bookworm-slim AS build

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json ./backend/package.json

RUN corepack pnpm install --frozen-lockfile

COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
COPY public ./public

COPY backend/tsconfig.json backend/prisma.config.ts ./backend/
COPY backend/prisma ./backend/prisma
COPY backend/src ./backend/src

RUN DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build?schema=public" \
    corepack pnpm --filter @finwise/backend exec prisma generate --no-hints

RUN VITE_API_BASE_URL=/api corepack pnpm run build

RUN corepack pnpm --filter @finwise/backend build


FROM python:3.14.3-slim-bookworm AS runtime

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates openssl libstdc++6 tini bash \
    && rm -rf /var/lib/apt/lists/*

COPY ai-service/requirements.txt ./ai-service/requirements.txt

RUN python -m pip install --no-cache-dir -r ai-service/requirements.txt

COPY --from=build /usr/local/bin/node /usr/local/bin/node

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist

COPY --from=build /app/backend/package.json ./backend/package.json
COPY --from=build /app/backend/node_modules ./backend/node_modules
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/prisma ./backend/prisma
COPY --from=build /app/backend/prisma.config.ts ./backend/prisma.config.ts

COPY ai-service/app ./ai-service/app
COPY deploy/start.sh ./deploy/start.sh

RUN sed -i 's/\r$//' /app/deploy/start.sh \
    && chmod +x /app/deploy/start.sh \
    && useradd --create-home --uid 10001 --shell /usr/sbin/nologin finwise

ENV NODE_ENV=production \
    SERVE_FRONTEND=true \
    HOST=0.0.0.0 \
    PORT=10000 \
    AI_SERVICE_URL=http://127.0.0.1:8000 \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

USER finwise

EXPOSE 10000

ENTRYPOINT ["/usr/bin/tini", "--"]

CMD ["/app/deploy/start.sh"]