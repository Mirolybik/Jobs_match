FROM node:24-alpine AS build
ARG NPM_REGISTRY=https://registry.npmjs.org
WORKDIR /web

COPY package*.json ./
RUN node -e 'const fs=require("fs");const p="package-lock.json";fs.writeFileSync(p,fs.readFileSync(p,"utf8").replaceAll("https://registry.npmjs.org",process.env.NPM_REGISTRY.replace(/\/$/,"")))' \
    && npm ci --registry="$NPM_REGISTRY" --no-audit --no-fund --maxsockets=3 --fetch-retries=2 --fetch-timeout=120000 --loglevel=http

COPY . .
ARG VITE_SHOW_DEMO_ACCOUNTS=false
ENV VITE_SHOW_DEMO_ACCOUNTS=$VITE_SHOW_DEMO_ACCOUNTS
RUN npm run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/dist /usr/share/nginx/html
EXPOSE 80
