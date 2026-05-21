# 数据库模型

## 关系图

```
User ──1:N──> ShortUrl
User ──1:N──> Session
Domain ──1:N──> ShortUrl
ShortUrl ──1:N──> Visit
```

## User (`users`)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| email | String (唯一) | 登录邮箱 |
| name | String | 显示名称 |
| password | String | bcrypt 哈希 |
| role | ADMIN / USER | 角色 |
| apiKey | String? (唯一) | API 接入密钥 |
| canCreatePermanent | Boolean | 允许永久链接 |
| canCustomCode | Boolean | 允许自定义短码 |
| canSetMaxVisits | Boolean | 允许访问次数上限 |
| maxVisitsLimit | Int? | 上限最大值 |
| canSetExpiration | Boolean | 允许有效期设置 |
| maxExpirationDays | Int? | 最大有效天数 |
| canSetPassword | Boolean | 允许密码保护 |
| canSetNumericPwd | Boolean | 允许数字密码 |
| canSetTextPwd | Boolean | 允许文本密码 |
| canFullEdit | Boolean | 允许完整编辑 |
| allowedDomains | String? | JSON 数组域名白名单 |
| deletedAt | DateTime? | 软删除时间 |

## ShortUrl (`short_urls`)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| shortCode | String | 短码（无唯一约束，依赖 [domainId, shortCode] 复合唯一） |
| domainId | String? | 所属域名 FK |
| originalUrl | String | 目标跳转 URL |
| password | String? | bcrypt 哈希密码 |
| name | String | 链接名称 |
| note | String? | 备注 |
| passwordType | NONE / RANDOM_NUMERIC / CUSTOM_TEXT | 密码类型 |
| plainPassword | String? | 明文密码 |
| expiresAt | DateTime? | 过期时间 |
| visitCount | Int | 访问次数 |
| maxVisits | Int? | 最大访问次数 |
| isActive | Boolean | 是否启用 |
| userId | String | 创建者 FK |

## Visit (`visits`)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| shortUrlId | String | 所属短链接 FK |
| ipAddress | String? | 访问者 IP |
| userAgent | String? | 用户代理 |
| visitedAt | DateTime | 访问时间 |

## Session (`sessions`)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| jti | String (唯一) | JWT ID |
| userId | String | 用户 FK |
| ipAddress | String? | 登录 IP |
| userAgent | String? | 登录 UA |
| isActive | Boolean | 是否活跃 |
| createdAt | DateTime | 创建时间 |
| lastUsedAt | DateTime | 最后使用时间 |

## Domain (`domains`)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| domain | String (唯一) | 域名 |
| isActive | Boolean | 是否启用 |
| enableHttps | Boolean | 是否 HTTPS |

## SystemSetting (`system_settings`)

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| key | String (唯一) | 键 |
| value | String | 值 |

已知键：`security_log_enabled`, `auto_cleanup_enabled`, `multi_domain_enabled`, `default_domain`, `default_domain_https`, `copy_template`
