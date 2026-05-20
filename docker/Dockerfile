# ========== Build Stage ==========
FROM node:24-alpine AS builder

WORKDIR /app

# 安装所有依赖并生成 lockfile
COPY package.json ./
RUN npm install && test -f package-lock.json

# 复制源码并构建
COPY . .
RUN npm run build

# 提取构建产物（不含任何源代码文件 .ts/.tsx）
RUN mkdir -p /out && \
  cp -r .next/standalone/. /out/ && \
  rm -rf /out/node_modules && \
  cp -r public /out/ && \
  cp -r prisma /out/ && \
  cp -r database /out/ && \
  cp package-lock.json /out/ && \
  # standalone 输出缺少 .next/static/，需手动复制
  mkdir -p /out/.next && cp -r .next/static /out/.next/static && \
  # 删除所有源代码文件，只保留运行时必需文件
  find /out -name "*.ts" -o -name "*.tsx" | xargs rm -f 2>/dev/null; \
  find /out -name "*.map" | xargs rm -f 2>/dev/null; \
  echo "=== /out/prisma/ ===" && ls -la /out/prisma/

# ========== Production Stage ==========
FROM node:24-alpine

WORKDIR /app

RUN apk add --no-cache openssl ca-certificates tzdata

# 只复制构建产物（不含任何源代码）
COPY --from=builder /out ./

# 入口脚本
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

EXPOSE 3000

ENTRYPOINT ["/entrypoint.sh"]
