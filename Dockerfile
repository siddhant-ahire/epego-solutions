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

COPY server.js seed.js ./
COPY public/ ./public/

# Railway supplies PORT at runtime. Mount the persistent volume at /data.
# Set ADMIN_PASSWORD in Railway Variables, never in the image.
EXPOSE 4179

# Prepare the writable directory on a root-owned volume, then drop privileges.
CMD ["node", "--input-type=module", "-e", "import fs from 'node:fs'; const dir = process.env.DATA_DIR; fs.mkdirSync(dir, {recursive:true, mode:0o700}); if (process.getuid() === 0) { fs.chownSync(dir, 1000, 1000); process.setgroups([]); process.setgid(1000); process.setuid(1000); } await import('./server.js');"]
