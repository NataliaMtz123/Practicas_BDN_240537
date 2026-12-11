# ============================================================================
# Servicio GraphQL de continuidad · Unidad 3
# Construir desde API/:  docker build -f graphql/Dockerfile -t ecommerce-u3-graphql .
# ============================================================================
FROM node:22-alpine AS deps
WORKDIR /app
COPY graphql/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production GRAPHQL_PORT=4000
COPY --from=deps /app/node_modules ./node_modules
COPY graphql/package*.json ./
COPY graphql/src ./src
RUN chown -R node:node /app
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:4000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
