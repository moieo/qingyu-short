# 部署指南

支持 **Docker**（推荐）和 **Standalone** 两种方式，数据库可选 PostgreSQL 或 SQLite。

## 环境要求

| 组件 | 版本 | 说明 |
|------|------|------|
| Node.js | >= 20 | Standalone 部署 |
| Bun | >= 1.2 | 开发环境推荐 |
| Podman/Docker | — | 容器部署 |
| PostgreSQL | >= 16 | PostgreSQL 模式 |

## 环境变量

| 变量 | 必填 | 默认值 | 说明 |
|------|------|--------|------|
| `DATABASE_URL` | 是 | — | 数据库连接串 |
| `JWT_SECRET` | 是 | — | 64 位随机 hex，缺失则启动失败 |
| `SECURITY_LOG_DIR` | 否 | `logs/security` | 审计日志目录 |
| `NEXT_PUBLIC_BASE_URL` | 否 | — | 公网地址 |
| `API_KEY_ENCRYPTION_KEY` | 否 | 自动生成 | API Key 加密密钥，如不设置则在 `.api_key_encryption_key` 文件中自动生成 |

### 生成 JWT_SECRET

```bash
openssl rand -hex 32
```

## Docker 部署

```bash
cd docker
bash build.sh           # 构建镜像
podman-compose up -d    # 启动（PostgreSQL）
# 或
podman-compose -f sqlite-compose.yml up -d  # SQLite 模式
```

构建产物为 `docker/qingyu-short.tar`，可分发到其他机器。使用 `bash load.sh` 导入。

## Standalone 部署

```bash
bun install
bun run build
export JWT_SECRET="<64-char-hex>"
export DATABASE_URL="postgresql://..."
bun run start
```

建议使用 PM2 管理进程：
```bash
pm2 start .next/standalone/server.js --name shorturl
```

## Nginx 反向代理

```nginx
server {
    listen 443 ssl;
    server_name short.example.com;

    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-XSS-Protection "1; mode=block" always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    client_max_body_size 1m;
}
```

## 数据库迁移

```bash
bun run db:migrate      # 开发环境
npx prisma migrate deploy  # 生产环境
```

Docker 部署中 `entrypoint.sh` 自动执行迁移。

## 数据迁移

### API Key 加密迁移

从旧版本升级时，已有 API Key 以明文存储。部署新版本后运行：

```bash
npx tsx scripts/migrate-api-keys.ts
```

此脚本将 `apiKey` 明文字段迁移到 `apiKeyHash` + `apiKeyEncrypted` 新格式。密钥自动从 `.api_key_encryption_key` 文件或 `API_KEY_ENCRYPTION_KEY` 环境变量读取。迁移后旧字段仍保留，确认无误后可手动清理。
