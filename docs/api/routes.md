# API 路由参考

## 认证

### POST /api/auth/login

登录。无需认证。频率限制：每 IP 每分钟 5 次。

```json
{ "email": "admin@example.com", "password": "admin123" }
```

**响应** `200`
```json
{ "ok": true, "data": { "id": "uuid", "email": "...", "name": "...", "role": "ADMIN" } }
```

### POST /api/auth/register

创建用户（仅管理员）。

### POST /api/auth/logout

退出登录，撤销当前 session。

### GET /api/auth/me

获取当前用户信息及权限。

### POST /api/auth/change-password

```json
{ "currentPassword": "old", "newPassword": "new" }
```

新密码至少 4 位。

### POST /api/auth/api-key

生成/重置 API Key。

### DELETE /api/auth/api-key

删除 API Key。

### GET /api/auth/sessions

最近 5 个活跃 session 列表。

### DELETE /api/auth/sessions

```json
{ "sessionId": "uuid" }
```
撤销指定 session（不能撤销当前设备）。

## 短链接

### GET /api/urls

列表。支持分页、搜索、状态/时间/用户筛选。

| 参数 | 说明 |
|------|------|
| `q` | 关键词搜索（shortCode/originalUrl/name） |
| `scope` | `mine` 或 `all`（管理员） |
| `userId` | 按用户筛选（管理员） |
| `status` | `active` / `disabled` / `expired` |
| `expiring` | `true` 即将过期（24 小时内） |
| `from` / `to` | 创建时间范围 ISO 字符串 |
| `page` / `pageSize` | 分页 |

### POST /api/urls

创建短链接。

```json
{
  "originalUrl": "https://example.com",
  "name": "名称",
  "note": "备注",
  "domain": "short.example.com",
  "customCode": "mycode",
  "expiration": "7d",
  "passwordType": "numeric",
  "customPassword": "123456",
  "maxVisits": 1000
}
```

### GET /api/urls/[code]

详情（含 PV/UV、7 天趋势、最近 20 条访问记录）。

### PATCH /api/urls/[code]

更新字段（仅支持 `originalUrl`、`name`、`note`、`isActive`、`maxVisits`、`expiresAt`）。

`originalUrl` 必须为有效 http/https 链接。`name`/`note` 最长 50 字符。

### DELETE /api/urls/[code]

删除（所有者或管理员）。

### POST /api/urls/[code]/verify

密码验证。频率限制：每 IP+Code 每分钟 10 次。

```json
{ "password": "123456", "domain": "short.example.com" }
```

`domain` 必须与请求的 Host 头匹配。

### PATCH /api/urls/[code]/password

修改密码。

```json
// RANDOM_NUMERIC
{ "regeneratePassword": true }

// CUSTOM_TEXT
{ "newPassword": "newpass" }
```

## 管理员

### GET /api/admin/users

用户列表。支持 `?q=搜索`、`?deleted=1`（含已删除）。

### POST /api/admin/users

创建用户。

### PATCH /api/admin/users/[id]

更新用户信息与权限。

### DELETE /api/admin/users/[id]

软删除（标记 `deletedAt`，撤销所有 session，清除 API Key）。

### POST /api/admin/users/[id]

永久删除（必须先软删除）。

### PUT /api/admin/users/[id]

恢复已删除用户。

### GET/PATCH /api/admin/settings

系统设置读写。支持 `security_log_enabled`、`auto_cleanup_enabled`、`multi_domain_enabled`、`default_domain`、`copy_template` 等。

### GET /api/admin/domains

域名列表。

### POST /api/admin/domains

添加域名。`{ "domain": "example.com", "enableHttps": true }`

### PATCH /api/admin/domains/[id]

更新 `isActive` / `enableHttps`。

### DELETE /api/admin/domains/[id]

删除域名。级联删除该域名下所有短链接。

## 数据

### GET /api/stats

概览统计。返回 PV/UV 趋势、浏览器/OS/地理分布、时段分布、创建趋势等。

### GET /api/domains

可用域名列表（受用户 `allowedDomains` 限制）。

### GET /api/cleanup

清理过期链接 + 已标记删除超过 30 天的用户。

## API Key 接入

### POST /api/access

详见 [docs/api/access.md](access.md)。
