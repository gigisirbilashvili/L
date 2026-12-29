FROM node:22-bookworm-slim AS workspace
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json prisma.config.ts ./
COPY apps/backend/prisma/schema.prisma ./apps/backend/prisma/
COPY apps/backend/src/prisma/database-url.ts ./apps/backend/src/prisma/
RUN npm ci --no-audit --no-fund
COPY . .

FROM workspace AS init
CMD ["npm", "run", "db:init"]

FROM workspace AS test
CMD ["sh", "-c", "npm run db:init && npm test"]

FROM workspace AS backend-build
RUN npm run build:backend && npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim AS backend
WORKDIR /app
COPY --from=backend-build /app/node_modules ./node_modules
COPY --from=backend-build /app/dist/apps/backend ./
USER node
CMD ["node", "main.js"]

FROM workspace AS frontend-build
RUN npm run build:frontend

FROM nginx:stable-alpine AS frontend
COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend-build /app/dist/apps/frontend/browser /usr/share/nginx/html
