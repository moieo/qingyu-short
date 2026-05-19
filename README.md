# ShortURL - 企业级短链接服务

基于 Next.js 16 + Prisma + PostgreSQL + Radix-UI 的全栈短链接管理平台。

## 技术栈

| 层 | 技术 |
|---|------|
| 前端框架 | Next.js 16 (App Router) + React 19 |
| 组件库 | Radix-UI (原语组件) + Tailwind CSS v4 |
| 图标 | Lucide React |
| 数据库 | PostgreSQL 18 (Podman 容器) |
| ORM | Prisma 6 |
| 认证 | JWT (jose) + httpOnly Cookie |
| 密码加密 | bcryptjs |
| 运行时 | Bun |

## 快速开始

### 1. 环境准备

```bash
# 安装依赖
bun install

# 复制环境变量（已提供默认值）
# .env 文件中 DATABASE_URL 配置了数据库连接
```

### 2. 数据库

```bash
# 创建数据库用户和数据库
podman exec postgresql psql -U postgres -c "CREATE USER shorturl WITH PASSWORD 'shorturl123';"
podman exec postgresql psql -U postgres -c "CREATE DATABASE shorturl OWNER shorturl;"
podman exec postgresql psql -U postgres -c "ALTER USER shorturl CREATEDB;"

# 运行迁移
bun run db:migrate

# 填充种子数据（创建默认管理员）
bun run db:seed
```

### 3. 启动

```bash
# 开发模式
bun run dev

# 生产构建并启动
bun run build:start
```

默认管理员账号：`admin@shorturl.local` / `admin123`

### 数据库相关命令

```bash
bun run db:generate    # 生成 Prisma Client
bun run db:migrate     # 运行迁移
bun run db:push        # 推送 schema 到数据库
bun run db:seed        # 填充种子数据
bun run db:studio      # 打开 Prisma Studio 数据管理界面
bun run db:reset       # 重置数据库（删除所有数据重新迁移）
```

## 项目架构

```
short-url/
├── app/                      # Next.js App Router
│   ├── [code]/               # 短链接访问入口（重定向 + 密码验证）
│   │   └── route.ts
│   ├── (auth)/
│   │   └── login/            # 登录页面
│   ├── dashboard/            # 用户仪表盘（受保护）
│   │   ├── create-form.tsx   # 创建短链接表单组件
│   │   ├── settings/         # API Key 管理
│   │   └── page.tsx          # 短链接列表
│   ├── admin/                # 管理后台（仅管理员）
│   │   └── page.tsx          # 用户管理
│   ├── api/                  # API 路由
│   │   ├── auth/             # 认证接口
│   │   │   ├── login/        # 登录
│   │   │   ├── register/     # 注册
│   │   │   ├── logout/       # 登出
│   │   │   └── me/           # 当前用户信息
│   │   ├── urls/             # 短链接 CRUD
│   │   │   ├── [code]/       # 单个链接操作
│   │   │   │   ├── route.ts  # GET/PATCH/DELETE
│   │   │   │   └── verify/   # 密码验证
│   │   │   └── route.ts      # 列表/创建
│   │   ├── admin/            # 管理员接口
│   │   │   ├── users/        # 用户管理
│   │   │   │   └── [id]/
│   │   │   └── settings/     # 系统设置
│   │   ├── access/           # API Key 接入
│   │   └── cleanup/          # 过期链接清理
│   ├── layout.tsx
│   ├── providers.tsx         # 主题 + Toast Provider
│   └── globals.css
├── components/
│   ├── layout/
│   │   └── header.tsx        # 导航栏
│   └── ui/                   # Radix-UI 基础组件
│       ├── button.tsx
│       ├── card.tsx
│       ├── dialog.tsx
│       ├── input.tsx
│       ├── select.tsx
│       ├── switch.tsx
│       ├── theme-provider.tsx
│       ├── theme-toggle.tsx
│       └── toast.tsx
├── lib/                      # 工具库
│   ├── prisma.ts             # Prisma 单例
│   ├── auth.ts               # JWT 认证
│   ├── password.ts           # 密码工具
│   ├── shortcode.ts          # 短码生成
│   └── api-utils.ts          # API 响应工具
├── prisma/
│   ├── schema.prisma         # 数据模型
│   ├── seed.ts               # 种子数据
│   └── migrations/           # 数据库迁移
├── proxy.ts                  # 路由保护
└── package.json
```

## 功能特性

### 用户系统
- 管理员和普通用户两级角色
- 管理员可创建/管理用户
- 至少保留一个管理员

### 短链接管理
- 创建短链接，支持自定义有效期（小时/天/月/年）
- 支持精确到年月日时分秒的到期时间
- 永久链接（管理员权限控制）
- 密码保护：随机6位数字 / 自定义文本 / 无密码
- 访问统计计数
- 启用/禁用链接

### API 接入
- 用户可生成 API Key
- 通过 Bearer Token 验证调用接口
- 支持程序化创建短链接

### 系统功能
- 自动清理过期短链接（兼容 Serverless Cron）
- 管理员可关闭自动清理
- 暗色/亮色主题切换

## API 文档

### 认证

```
POST /api/auth/login    { email, password }
POST /api/auth/register { email, name, password }
POST /api/auth/logout
GET  /api/auth/me
```

### 短链接

```
GET   /api/urls               # 列表
POST  /api/urls               # 创建 { originalUrl, expiration, passwordType, customPassword }
PATCH /api/urls/[code]        # 更新 { originalUrl?, isActive? }
DELETE /api/urls/[code]       # 删除
POST  /api/urls/[code]/verify # 验证密码 { password }
```

### Admin

```
GET    /api/admin/users              # 用户列表
POST   /api/admin/users              # 创建用户
PATCH  /api/admin/users/[id]         # 更新用户
DELETE /api/admin/users/[id]         # 删除用户
GET    /api/admin/settings           # 系统设置
PATCH  /api/admin/settings           # 更新设置
```

### API Key 接入

```
POST /api/access
Authorization: Bearer <api-key>
Body: { originalUrl, expiration?, passwordType?, customPassword? }
```
