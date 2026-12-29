FROM node:22-bookworm-slim AS workspace
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .

FROM workspace AS test
CMD ["npm", "test"]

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
