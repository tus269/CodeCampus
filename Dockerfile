# Dockerfile chuẩn để deploy lên Render, Railway, Fly.io hoặc VPS
# ---------------------------------------------------------------------------
# Stage 1: build giao diện React + Vite (cần devDependencies)
# ---------------------------------------------------------------------------
FROM node:24-alpine AS build

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml ./
# Không fallback sang `npm install`: lockfile lệch phải làm build thất bại thay vì âm thầm đổi phiên bản
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm run build

# ---------------------------------------------------------------------------
# Stage 2: runtime tối giản — server không có dependency runtime nào ngoài Node.js
# ---------------------------------------------------------------------------
FROM node:24-alpine AS runtime

# Chỉ cài Python khi thực sự bật chấm cục bộ (ALLOW_UNSAFE_LOCAL_JUDGE=true); production nên dùng Judge0
ARG INSTALL_PYTHON=false
RUN apk add --no-cache su-exec \
  && if [ "$INSTALL_PYTHON" = "true" ]; then apk add --no-cache python3; fi

WORKDIR /app

COPY --from=build /app/package.json ./package.json
COPY --from=build /app/server ./server
COPY --from=build /app/dist ./dist
# Migrations nằm NGOÀI volume dữ liệu: volume cũ không thể che mất migration mới của image
COPY --from=build /app/database/migrations ./migrations
COPY docker/entrypoint.sh /usr/local/bin/codecampus-entrypoint
RUN chmod +x /usr/local/bin/codecampus-entrypoint \
  && mkdir -p /app/database \
  && chown -R node:node /app/database

# Thư mục chứa SQLite bền vững (giữ nguyên đường dẫn cũ để tương thích dữ liệu đã có)
VOLUME ["/app/database"]

ENV NODE_ENV=production
ENV PORT=3001
ENV DB_PATH=/app/database/oj.sqlite
ENV MIGRATIONS_DIR=/app/migrations

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3001}/healthz" || exit 1

# Entrypoint sửa quyền volume rồi hạ quyền xuống user `node` (không chạy server bằng root)
ENTRYPOINT ["codecampus-entrypoint"]
CMD ["node", "--no-warnings", "server/index.js"]
