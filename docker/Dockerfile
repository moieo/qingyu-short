# ========== Build Stage ==========
# 使用完整版 node:24（含 Python/gcc，用于编译原生模块）
FROM node:24 AS builder

WORKDIR /app

# 安装所有依赖并生成 lockfile
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --ignore-scripts && test -f yarn.lock

# 复制源码并构建
COPY . .
RUN yarn build

# 提取构建产物（不含任何源代码文件 .ts/.tsx）
RUN mkdir -p /out && \
  cp -r .next/standalone/. /out/ && \
  rm -rf /out/node_modules && \
  cp -r public /out/ && \
  cp -r prisma /out/ && \
  cp -r database /out/ && \
  cp package.json yarn.lock /out/ && \
  # 预编译的原生模块（ts-ip2region2 的 .node 文件）
  mkdir -p /out/node_modules/ts-ip2region2/build/Release && \
  cp node_modules/ts-ip2region2/build/Release/ip2region.node /out/node_modules/ts-ip2region2/build/Release/ && \
  cp -r node_modules/ts-ip2region2/dist /out/node_modules/ts-ip2region2/dist && \
  cp node_modules/ts-ip2region2/package.json /out/node_modules/ts-ip2region2/ && \
  # 同时复制一份到独立位置，供 entrypoint 在 yarn install 后恢复
  cp node_modules/ts-ip2region2/build/Release/ip2region.node /out/ip2region.node && \
  cp -r node_modules/ts-ip2region2/dist /out/ts-ip2region2-dist && \
  # standalone 输出缺少 .next/static/，需手动复制
  mkdir -p /out/.next && cp -r .next/static /out/.next/static && \
  # 删除所有源代码文件
  find /out -name "*.ts" -o -name "*.tsx" | xargs rm -f 2>/dev/null; \
  find /out -name "*.map" | xargs rm -f 2>/dev/null; \
  echo "=== /out/ ===" && ls -la /out/

# ========== Production Stage ==========
FROM node:24-alpine

WORKDIR /app

RUN apk add --no-cache openssl ca-certificates tzdata && corepack enable

# 构建产物
COPY --from=builder /out ./

# 入口脚本
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

EXPOSE 3000

ENTRYPOINT ["/entrypoint.sh"]
