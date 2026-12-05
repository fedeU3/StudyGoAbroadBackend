# Imagen del backend para Fly.io (la usan las dos apps: development y produccion).
# Se construye desde la raiz del repo:
#   docker build -t studygoabroad-backend .
# Lo que no entra en la imagen esta en .dockerignore.

# ---------- Etapa 1: build ----------
# Se instalan todas las dependencias (incluidas las dev) y se compila el TypeScript.
# De esta etapa solo llega a la final lo que se copia con COPY --from=build.
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Primero solo los manifiestos: si no cambian, Docker reusa la capa de npm ci.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Deja en node_modules solo las dependencias de produccion
RUN npm prune --omit=dev

# ---------- Etapa 2: runtime ----------
# Sin codigo fuente, sin TypeScript y sin devDependencies.
FROM node:22-bookworm-slim
# Con NODE_ENV=production la app exige CORS_ORIGIN (ver main.ts)
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app

COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

# La imagen de Node trae el usuario "node"; no hace falta correr como root
USER node

# Debe coincidir con internal_port de fly.toml
EXPOSE 3000

CMD ["node", "dist/main.js"]
