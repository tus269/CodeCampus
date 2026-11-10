# Dockerfile chuẩn để deploy lên Render, Railway, Fly.io hoặc VPS
FROM node:24-alpine

WORKDIR /app

# Cài đặt dependencies
COPY package.json pnpm-lock.yaml* ./
RUN corepack enable && pnpm install --frozen-lockfile || npm install

# Copy mã nguồn và build giao diện React + Vite
COPY . .
RUN npm run build

# Khởi tạo thư mục chứa SQLite
RUN mkdir -p /app/database

ENV NODE_ENV=production
ENV PORT=3001
ENV DB_PATH=/app/database/oj.sqlite

EXPOSE 3001

# Chạy Unified Server (phục vụ cả Frontend tĩnh tại dist/ và Backend API /api/*)
CMD ["node", "--no-warnings", "server/index.js"]
