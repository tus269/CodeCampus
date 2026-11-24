# Dockerfile chuẩn để deploy lên Render, Railway, Fly.io hoặc VPS
FROM node:24-alpine

WORKDIR /app

# Cài đặt dependencies
COPY package.json pnpm-lock.yaml* ./
RUN corepack enable && pnpm install --frozen-lockfile || npm install

# Copy mã nguồn (đã lọc qua .dockerignore) và build giao diện React + Vite
COPY . .
RUN npm run build

# Khởi tạo thư mục chứa SQLite bền vững
RUN mkdir -p /app/database
VOLUME ["/app/database"]

ENV NODE_ENV=production
ENV PORT=3001
ENV DB_PATH=/app/database/oj.sqlite

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3001}/healthz" || exit 1

# Chạy Unified Server (phục vụ cả Frontend tĩnh tại dist/ và Backend API /api/*)
CMD ["node", "--no-warnings", "server/index.js"]
