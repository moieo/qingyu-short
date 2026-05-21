# API Key 接入

通过 API Key 以程序化方式创建短链接，适用于 CI/CD、自动化脚本等场景。

## API Key 管理

登录后进入 **账户设置 → API Key** 生成或删除。

格式：`shorturl_` 开头 + 32 位随机字母数字字符。

## 鉴权

```
Authorization: Bearer shorturl_abc123def456ghi789jkl
```

## 创建短链接

```
POST /api/access
Content-Type: application/json
Authorization: Bearer <api-key>
```

### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `originalUrl` | string | **是** | 仅支持 http/https |
| `name` | string | 否 | 名称 |
| `note` | string | 否 | 备注 |
| `domain` | string | 否 | 指定域名 |
| `customCode` | string | 否 | 3-16 位字母/数字/`_`/`-` |
| `expiration` | string | 否 | `1h` `7d` `30d` `1y` `permanent` 或 ISO 日期 |
| `passwordType` | string | 否 | `none` / `random` / `numeric` / `custom` |
| `customPassword` | string | 否 | 配合 passwordType 使用 |
| `maxVisits` | number | 否 | 访问次数上限 |

### 响应

```json
{
  "ok": true,
  "data": {
    "shortUrl": "https://short.example.com/abc123",
    "shortCode": "abc123",
    "plainPassword": "482917",
    "passwordType": "RANDOM_NUMERIC",
    "expiresAt": "2026-05-27T12:00:00.000Z"
  }
}
```

> **注意**：`plainPassword` 在创建时返回，也可通过短链接管理 API（GET/PATCH）再次获取。

### 示例

```bash
curl -X POST https://your-domain.com/api/access \
  -H "Authorization: Bearer shorturl_abc123" \
  -H "Content-Type: application/json" \
  -d '{
    "originalUrl": "https://example.com/very/long/url",
    "expiration": "7d",
    "passwordType": "numeric",
    "customPassword": "888888"
  }'
```

## 错误码

| 状态码 | 说明 |
|--------|------|
| 400 | 参数错误 |
| 401 | 缺少或无效的 API Key |
| 403 | 权限不足 |
| 429 | 请求过于频繁 |
| 500 | 服务端错误 |

## 最佳实践

1. API Key 等同于密码，不要提交到代码仓库
2. 定期轮换 API Key
3. 遇到 500 错误时实施指数退避重试
4. 敏感链接启用密码保护
