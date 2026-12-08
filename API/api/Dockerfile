# ============================================================================
# API REST híbrida · Unidad 3
# Construir desde API/:  docker build -f api/Dockerfile -t ecommerce-u3-api .
# ============================================================================
FROM node:22-alpine AS deps
WORKDIR /app
COPY api/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=deps /app/node_modules ./node_modules
COPY api/package*.json ./
COPY api/src ./src
COPY api/scripts ./scripts
RUN mkdir -p logs && chown -R node:node /app
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
