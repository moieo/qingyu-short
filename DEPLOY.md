# 部署文档

支持 **Docker**（推荐）和 **Standalone** 两种部署方式，数据库可选 **PostgreSQL** 或 **SQLite**。

---

## 目录

- [环境要求](#环境要求)
- [环境变量](#环境变量)
- [Docker 部署](#docker-部署)
  - [构建镜像](#构建镜像)
  - [PostgreSQL 部署](#postgresql-部署)
  - [SQLite 部署](#sqlite-部署)
  - [导入与分发](#导入与分发)
  - [自定义配置](#自定义配置)
- [Standalone 部署](#standalone-部署)
  - [构建](#构建)
  - [运行](#运行)
  - [反向代理](#反向代理)
- [数据库迁移](#数据库迁移)
- [安全加固](#安全加固)

---

## 环境要求

| 组件 | 版本要求 | 说明 |
|------|---------|------|
| Node.js | >= 20 | Standalone 部署需要 |
| Bun | >= 1.2 | 开发环境推荐 |
| Podman / Docker | 任意 | Docker 部署需要 |
| PostgreSQL | >= 16 | PostgreSQL 模式需要 |

---

## 环境变量

| 变量 | 必填 | 默认值 | 说明 |
|------|------|--------|------|
| `DATABASE_URL` | 是 | — | 数据库连接串 |
| `JWT_SECRET` | 是 | — | JWT 密钥，生产环境请用 64 位随机字符串 |
| `SECURITY_LOG_DIR` | 否 | `logs/security` | 安全审计日志目录（相对或绝对路径） |
| `NEXT_PUBLIC_BASE_URL` | 否 | — | 公网访问地址，影响短链接的返回域名 |

### DATABASE_URL 格式

```bash
# PostgreSQL
DATABASE_URL="postgresql://user:password@host:5432/dbname"

# SQLite
DATABASE_URL="file:/data/shorturl.db"
```

### JWT_SECRET 生成

```bash
# Linux / macOS
openssl rand -hex 32

# 或使用 Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Docker 部署

### 构建镜像

项目提供了构建脚本，自动检测 podman 或 docker：

```bash
cd docker
bash build.sh
```

构建产物为 `docker/qingyu-short.tar`，可分发到其他机器。

构建过程说明：
1. **Build Stage**：使用 `node:24` 完整镜像安装依赖并构建
2. **Production Stage**：使用 `node:24-alpine` 精简镜像运行
3. 自动保留 IP 地理定位所需的原生模块（`ts-ip2region2`）
4. 构建产物自动剔除 `.ts`/`.tsx` 源文件和 `.map` 文件

### PostgreSQL 部署

编辑 `docker/docker-compose.yml`，按需修改环境变量：

```bash
cd docker
# 启动
podman-compose up -d

# 查看日志
podman-compose logs -f

# 停止
podman-compose down
```

启动后：
- 应用运行在 `http://localhost:3000`
- 自动执行数据库迁移和种子数据初始化
- 默认管理员账号见启动日志

### SQLite 部署

适合单机测试或小规模使用，无需外部数据库：

```bash
cd docker
podman-compose -f sqlite-compose.yml up -d
```

SQLite 模式下：
- 数据持久化在 Docker 卷 `shorturl-data` 中
- 不支持多实例部署
- 适合每日 PV < 10,000 的场景

### 导入与分发

在无构建环境的机器上导入镜像：

```bash
cd docker
# 从 tar 文件导入镜像
bash load.sh

# 启动
podman-compose up -d
```

`load.sh` 会自动完成镜像导入和标签设置。

### 自定义配置

创建 `docker/.env` 文件覆写默认环境变量：

```bash
# docker/.env
JWT_SECRET=your-64-char-random-hex-string
DATABASE_URL=postgresql://shorturl:pass@postgres:5432/shorturl
SECURITY_LOG_DIR=/data/logs/security
```

然后在 `docker-compose.yml` 中添加 `env_file`：

```yaml
services:
  shorturl:
    env_file: .env
```

---

## Standalone 部署

不依赖容器，直接在服务器上运行。

### 构建

```bash
# 安装依赖
npm install

# 构建
npm run build
```

构建产物在 `.next/standalone/` 目录下，包含：
- `server.js` — 应用入口
- `node_modules/` — 生产依赖
- `public/` — 静态资源
- `prisma/` — 数据库 schema 和迁移文件
- `database/` — IP 地理定位库

### 运行

```bash
# 设置环境变量
export DATABASE_URL="postgresql://user:pass@localhost:5432/shorturl"
export JWT_SECRET="<64-char-random-hex>"
export NODE_ENV=production

# 复制必要资源到 standalone 目录
cp -r public .next/standalone/
cp -r prisma .next/standalone/
cp -r database .next/standalone/

# 进入 standalone 目录
cd .next/standalone

# 安装生产依赖
npm ci --production --ignore-scripts

# 恢复 IP 地理定位原生模块（如有）
# 从原项目 node_modules 复制 ts-ip2region2 到当前 node_modules

# 生成 Prisma Client 并执行迁移
npx prisma generate
npx prisma migrate deploy

# 启动
node server.js
```

建议使用进程管理器（如 PM2）管理：

```bash
npm install -g pm2
pm2 start .next/standalone/server.js --name shorturl
pm2 save
pm2 startup
```

### 反向代理

推荐使用 Nginx 反向代理：

```nginx
server {
    listen 80;
    server_name short.example.com;

    # 可选：重定向到 HTTPS（需先配置 SSL）
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name short.example.com;

    ssl_certificate     /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;

    # 安全头
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-XSS-Protection "1; mode=block" always;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
    }

    # 限制上传大小
    client_max_body_size 1m;
}
```

---

## 数据库迁移

```bash
# 开发环境
bun run db:migrate

# 生产环境
npx prisma migrate deploy

# 仅推 schema（生产环境 SQLite）
npx prisma db push
```

Docker 部署中 `entrypoint.sh` 会自动执行迁移，无需手动操作。

---

## 安全加固

### 生产环境检查清单

1. **JWT 密钥**：务必替换为 64 位随机十六进制字符串
2. **管理员密码**：首次登录后立即修改默认密码
3. **HTTPS**：配置反向代理强制 HTTPS
4. **IP 白名单**：如仅内网使用，在反向代理层加 IP 限制
5. **API Key 轮换**：定期重新生成 API Key
6. **审计日志**：开启安全审计日志并定期归档
7. **数据库备份**：定期备份 PostgreSQL / SQLite 数据
8. **系统更新**：关注依赖安全更新

### JWT 密钥

```bash
# 生成强密钥
openssl rand -hex 32
# 输出示例: 08b40826e01230c8afa4acdae1a2914f878ceb5367a0d1744d28ab412825f9ca
```

### 防火墙

```bash
# 仅暴露必要端口
iptables -A INPUT -p tcp --dport 3000 -j ACCEPT
iptables -A INPUT -j DROP
```

---

## 附录

### 目录结构说明

```
short-url/
├── docker/
│   ├── Dockerfile           # 多阶段构建
│   ├── docker-compose.yml   # PostgreSQL 编排
│   ├── sqlite-compose.yml   # SQLite 编排
│   ├── build.sh             # 构建脚本
│   ├── load.sh              # 导入脚本
│   └── entrypoint.sh        # 容器入口（自动迁移+启动）
├── prisma/
│   ├── schema.prisma        # PostgreSQL schema
│   ├── schema.sqlite.prisma # SQLite schema
│   └── migrations/          # 数据库迁移
├── database/                # IP 地理定位库
└── .env                     # 环境配置
```
