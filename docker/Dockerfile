# ========== Build Stage ==========
# 使用完整版 node:24（含 Python/gcc，用于编译原生模块）
FROM node:24 AS builder

WORKDIR /app

# 安装所有依赖并生成 lockfile
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile --ignore-scripts && test -f yarn.lock

# 编译 ts-ip2region2 原生模块（yarn install 跳过了 scripts，或预编译文件不存在）
RUN cd node_modules/ts-ip2region2 && (test -f build/Release/ip2region.node || npx node-gyp rebuild) 2>/dev/null; exit 0

# 复制源码并构建
COPY . .
RUN npx prisma generate && yarn build

# 提取构建产物（不含任何源代码文件 .ts/.tsx）
RUN mkdir -p /out && \
  cp -r .next/standalone/. /out/ && \
  rm -rf /out/node_modules && \
  cp -r public /out/ && \
  cp -r prisma /out/ && \
  cp -r database /out/ && \
  cp package.json yarn.lock /out/ && \
  # standalone 输出缺少 .next/static/，需手动复制
  mkdir -p /out/.next && cp -r .next/static /out/.next/static

# 预编译的原生模块（ts-ip2region2 的 .node 文件，可能不存在）
RUN mkdir -p /out/node_modules/ts-ip2region2/build/Release && \
  cp node_modules/ts-ip2region2/build/Release/ip2region.node /out/node_modules/ts-ip2region2/build/Release/ 2>/dev/null || true; \
  cp -r node_modules/ts-ip2region2/dist /out/node_modules/ts-ip2region2/dist 2>/dev/null || true; \
  cp node_modules/ts-ip2region2/package.json /out/node_modules/ts-ip2region2/ 2>/dev/null || true; \
  cp node_modules/ts-ip2region2/build/Release/ip2region.node /out/ip2region.node 2>/dev/null || true; \
  cp -r node_modules/ts-ip2region2/dist /out/ts-ip2region2-dist 2>/dev/null || true

# 清理运行时不需要的源文件
RUN rm -rf /out/app /out/components /out/lib /out/scripts /out/docs /out/docker /out/.next/cache 2>/dev/null; \
  rm -f /out/AGENTS.md /out/CLAUDE.md /out/REASONIX.md /out/README.md /out/.env /out/.env* /out/next.config.ts /out/postcss.config.mjs /out/eslint.config.mjs /out/tsconfig.json /out/tsconfig.tsbuildinfo /out/bun.lock /out/package-lock.json 2>/dev/null; \
  find /out -name "*.ts" -o -name "*.tsx" | xargs rm -f 2>/dev/null; \
  find /out -name "*.map" | xargs rm -f 2>/dev/null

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
