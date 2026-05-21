# 系统架构

## 认证流程

```
用户 → 登录表单 → POST /api/auth/login
  ├─ 验证邮箱/密码 (bcrypt)
  ├─ 签发 JWT (jose, HS256, 7天)
  │    payload: { userId, email, role, jti }
  ├─ 设置 httpOnly cookie (sameSite=lax, secure=生产)
  └─ 创建 Session 记录到数据库

后续请求
  ├─ 中间件 (proxy.ts) 验证 JWT + 检查 session.isActive
  ├─ API 路由 (lib/auth.ts) 验证 JWT + 提取 payload
  └─ 管理员路由额外检查 role === "ADMIN"
```

### 中间件保护路径

| 路径 | 保护类型 |
|------|---------|
| `/dashboard*` | 需有效 JWT + 活跃 session |
| `/admin*` | 需有效 JWT + 活跃 session |
| `/api/admin/*` | 需有效 JWT + 活跃 session |
| `/login` | 已登录用户重定向到 /dashboard |

### 安全机制

- **JWT 密钥**：通过 `JWT_SECRET` 环境变量配置，缺失则应用启动失败
- **Session 撤销**：每个 JWT 包含唯一 `jti`，服务端可逐条标记失效
- **httpOnly Cookie**：防止 XSS 窃取 token
- **SameSite=Lax**：CSRF 防护
- **频率限制**：登录接口每 IP 每分钟 5 次，密码验证每 IP+Code 每分钟 10 次
- **安全审计日志**：中间件异步写入 ISO 27001 格式日志

## 短链接重定向流程

```
用户访问 GET /[code]
  ├─ 解析 Host 头 → 查找域名记录 → domainId
  ├─ 查询 shortCode + domainId 匹配的 ShortUrl
  ├─ 检查 isActive / expiresAt / maxVisits
  ├─ 有密码 → 渲染 PasswordGate 组件
  │    └─ 用户提交密码 → POST /api/urls/[code]/verify
  │         ├─ 频率限制检查
  │         ├─ 域名验证（body.domain vs Host 头）
  │         ├─ 密码验证 (bcrypt)
  │         ├─ 事务写入 Visit + 递增 visitCount
  │         └─ 返回 originalUrl → 前端跳转
  └─ 无密码 → 事务写入 Visit + 递增 visitCount → 302 跳转
```

## API 架构

```
API 路由
├─ 公开
│   └─ POST /api/auth/login
├─ JWT 认证
│   ├─ GET/POST /api/urls
│   ├─ GET/PATCH/DELETE /api/urls/[code]
│   ├─ GET /api/stats, /api/domains
│   └─ POST /api/auth/change-password
├─ JWT + ADMIN
│   ├─ GET/POST /api/admin/users
│   ├─ PATCH/DELETE/POST/PUT /api/admin/users/[id]
│   ├─ GET/PATCH /api/admin/settings
│   ├─ GET/POST /api/admin/domains
│   ├─ PATCH/DELETE /api/admin/domains/[id]
│   ├─ GET /api/cleanup
│   └─ POST /api/auth/register
├─ API Key (Bearer)
│   └─ POST /api/access
└─ 无认证
    └─ POST /api/urls/[code]/verify
```

## 权限系统

12 项独立布尔权限，精确控制用户能力：

| 权限 | 描述 |
|------|------|
| `canCreatePermanent` | 允许创建永久链接 |
| `canCustomCode` | 允许使用自定义短码 |
| `canSetMaxVisits` | 允许设置访问次数上限 |
| `maxVisitsLimit` | 访问次数上限最大值（null=不限制） |
| `canSetExpiration` | 允许设置有效期 |
| `maxExpirationDays` | 有效期最大天数（null=不限制） |
| `canSetPassword` | 允许设置密码保护 |
| `canSetNumericPwd` | 允许数字密码 |
| `canSetTextPwd` | 允许文本密码 |
| `canFullEdit` | 允许修改过期时间/访问次数 |
| `allowedDomains` | 允许使用的域名列表（JSON 数组） |

## 数据流

```
创建短链接
  POST /api/urls
  ├─ 权限检查（12项权限逐一验证）
  ├─ URL 格式验证（仅 http/https）
  ├─ 有效期解析 + maxExpirationDays 限制
  ├─ 短码生成（自定义或 nanoid 自动生成）
  ├─ 密码处理（bcrypt 哈希 + 明文暂存）
  └─ Prisma 写入 ShortUrl

访问记录
  GET /[code] 或 POST /api/urls/[code]/verify
  └─ Prisma $transaction
       ├─ Visit.create() 创建访问记录
       └─ ShortUrl.update() 递增 visitCount
