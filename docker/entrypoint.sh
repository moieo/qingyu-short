#!/bin/sh
set -e

# ========== 数据库选择 ==========
# 环境变量 DATABASE_PROVIDER: postgresql | sqlite (默认 postgresql)
# 环境变量 DATABASE_URL: 数据库连接串
#   PostgreSQL: postgresql://user:pass@host:5432/db
#   SQLite:     file:/data/shorturl.db
# 环境变量 SQLITE_PATH: SQLite 文件路径 (DATABASE_PROVIDER=sqlite 时生效, 默认 /data/shorturl.db)

PROVIDER="${DATABASE_PROVIDER:-postgresql}"

if [ "$PROVIDER" = "sqlite" ]; then
  echo "[entrypoint] 使用 SQLite 数据库"
  SQLITE_PATH="${SQLITE_PATH:-/data/shorturl.db}"
  mkdir -p "$(dirname "$SQLITE_PATH")"
  export DATABASE_URL="file:${SQLITE_PATH}"
  cp prisma/schema.sqlite.prisma prisma/schema.active.prisma
else
  echo "[entrypoint] 使用 PostgreSQL 数据库"
  cp prisma/schema.prisma prisma/schema.active.prisma
fi

mkdir -p prisma
ln -sf schema.active.prisma prisma/schema.prisma

# ========== 安装生产依赖 ==========
echo "[entrypoint] 安装生产依赖 (npm ci --production)..."
npm ci --production --ignore-scripts 2>/dev/null || npm install --production --ignore-scripts

# 恢复预编译的 ts-ip2region2 原生模块（npm ci --ignore-scripts 不会编译 .node 文件）
if [ -f "/app/ip2region.node" ]; then
  mkdir -p /app/node_modules/ts-ip2region2/build/Release && \
  cp /app/ip2region.node /app/node_modules/ts-ip2region2/build/Release/ && \
  cp -r /app/ts-ip2region2-dist /app/node_modules/ts-ip2region2/dist 2>/dev/null
  echo "[entrypoint] 已恢复预编译的 ts-ip2region2 模块"
fi

# ========== 数据库初始化 ==========
echo "[entrypoint] 生成 Prisma Client..."
npx prisma generate

echo "[entrypoint] 运行数据库迁移..."
if [ "$PROVIDER" = "sqlite" ]; then
  npx prisma db push --accept-data-loss 2>/dev/null || npx prisma db push
else
  npx prisma migrate deploy 2>/dev/null || npx prisma db push
fi

# 种子数据
echo "[entrypoint] 检查并初始化种子数据..."
node prisma/seed.js 2>/dev/null || true

# ========== 启动应用 ==========
echo "[entrypoint] 启动晴雨短网址服务..."
exec node server.js
