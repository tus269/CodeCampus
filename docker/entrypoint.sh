#!/bin/sh
# Container entrypoint: fix ownership of the persistent DB volume (older images created it as
# root), then drop privileges and run the server as the unprivileged `node` user.
set -e
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$(dirname "${DB_PATH:-/app/database/oj.sqlite}")"
  chown -R node:node "$(dirname "${DB_PATH:-/app/database/oj.sqlite}")"
  exec su-exec node "$@"
fi
exec "$@"
