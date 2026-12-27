FROM node:24-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4179 \
    DATA_DIR=/data/zepego

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --include=optional --no-audit --no-fund \
    && node -e "require('sharp'); require('node:sqlite')" \
    && npm cache clean --force

COPY server.js backups.js seed.js docker-start.js ./
COPY public/ ./public/

# Railway supplies PORT at runtime. Mount the persistent volume at /data.
# Set ADMIN_PASSWORD in Railway Variables, never in the image.
EXPOSE 4179

# Initialize the mounted volume before switching to the unprivileged node user.
CMD ["node", "docker-start.js"]
