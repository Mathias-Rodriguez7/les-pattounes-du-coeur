# =====================================================================
# IMAGE DE PRODUCTION (Coolify, site de test puis site final)
# En local, c'est Dockerfile.dev qui sert (docker-compose.yml).
#
# Deux étapes :
#   1. « build » : installe tout et fabrique le site (dossier build/)
#   2. « runtime » : l'image finale, sans le code source ni les outils de build inutiles
# =====================================================================

# ---------- 1. Fabrication ----------
FROM node:24-alpine AS build
WORKDIR /app

# D'abord les dépendances seules : tant que package*.json ne change pas,
# Docker réutilise cette étape (déploiements bien plus rapides)
COPY package*.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
RUN npm ci

# Puis le code, et la fabrication du site
COPY . .
RUN npx svelte-kit sync && npx prisma generate && npm run build

# On garde TOUTES les dépendances (y compris celles de développement) : prisma sert aux
# migrations, tsx au seed et aux scripts. L'image est plus lourde, mais rien ne manque.

# ---------- 2. Image finale ----------
FROM node:24-alpine AS runtime
WORKDIR /app

ENV NODE_ENV=production \
	PORT=3000 \
	HOST=0.0.0.0

# Le site fabriqué, les dépendances, et ce qu'il faut pour les migrations et les scripts
# (src/ : le seed réutilise le hachage des mots de passe)
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/src ./src
# Les photos d'exemple du seed démo (static/img/cats)
COPY --from=build /app/static ./static

# Ne pas tourner en root : l'utilisateur « node » existe déjà dans l'image
USER node

EXPOSE 3000

# Au démarrage : on applique les migrations en attente (rien si la base est à jour),
# puis on lance le site. « exec » : node reçoit directement l'ordre d'arrêt de Coolify.
CMD ["sh", "-c", "npx prisma migrate deploy && exec node build/index.js"]
