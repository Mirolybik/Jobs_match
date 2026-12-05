# syntax=docker/dockerfile:1

FROM node:24-alpine AS builder
ARG NPM_REGISTRY=https://registry.npmjs.org
RUN sed -i 's|dl-cdn.alpinelinux.org|cdn.alpinelinux.org|g' /etc/apk/repositories && apk add --no-cache openssl
WORKDIR /app

COPY package*.json ./
RUN node -e 'const fs=require("fs");const p="package-lock.json";fs.writeFileSync(p,fs.readFileSync(p,"utf8").replaceAll("https://registry.npmjs.org",process.env.NPM_REGISTRY.replace(/\/$/,"")))' \
    && npm ci --registry="$NPM_REGISTRY" --no-audit --no-fund --maxsockets=3 --fetch-retries=2 --fetch-timeout=120000 --loglevel=http

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build

# Prisma CLI необходим для применения миграций при запуске.
FROM node:24-alpine AS runtime
RUN sed -i 's|dl-cdn.alpinelinux.org|cdn.alpinelinux.org|g' /etc/apk/repositories && apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY package*.json ./

EXPOSE 3000
CMD ["node", "dist/main.js"]
