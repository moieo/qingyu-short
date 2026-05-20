# API Key 接入文档

通过 API Key 以程序化方式创建短链接，适用于 CI/CD、自动化脚本、第三方集成等场景。

---

## 目录

- [1. API Key 管理](#1-api-key-管理)
- [2. 鉴权方式](#2-鉴权方式)
- [3. 创建短链接](#3-创建短链接)
- [4. 请求参数](#4-请求参数)
- [5. 有效期说明](#5-有效期说明)
- [6. 密码保护](#6-密码保护)
- [7. 响应格式](#7-响应格式)
- [8. 错误码](#8-错误码)
- [9. 完整示例](#9-完整示例)
- [10. 最佳实践](#10-最佳实践)

---

## 1. API Key 管理

### 生成 API Key

登录后进入 **账户设置 → API Key**，点击"生成 API Key"。

也可以在登录状态下通过 API 生成：

```bash
curl -X POST https://your-domain.com/api/auth/api-key \
  -H "Cookie: session=<your-session-cookie>"
```

响应：

```json
{
  "ok": true,
  "data": {
    "apiKey": "shorturl_abc123def456ghi789jkl"
  }
}
```

### 删除 API Key

```bash
curl -X DELETE https://your-domain.com/api/auth/api-key \
  -H "Cookie: session=<your-session-cookie>"
```

---

## 2. 鉴权方式

所有 API Key 接口使用 **Bearer Token** 鉴权，将 API Key 放入请求头：

```
Authorization: Bearer shorturl_abc123def456ghi789jkl
```

---

## 3. 创建短链接

```
POST /api/access
Authorization: Bearer <api-key>
Content-Type: application/json
```

### 最小请求

```json
{
  "originalUrl": "https://example.com/very/long/url"
}
```

### 完整请求

```json
{
  "originalUrl": "https://example.com/very/long/url",
  "name": "我的链接",
  "note": "备注信息",
  "domain": "short.example.com",
  "customCode": "my-code",
  "expiration": "7d",
  "passwordType": "none",
  "customPassword": null,
  "maxVisits": 1000
}
```

---

## 4. 请求参数

| 参数 | 类型 | 必填 | 默认值 | 说明 |
|------|------|------|--------|------|
| `originalUrl` | string | **是** | — | 目标跳转 URL，仅支持 `http://` 和 `https://` |
| `name` | string | 否 | `null` | 链接名称，用于列表展示 |
| `note` | string | 否 | `null` | 备注信息 |
| `domain` | string | 否 | `null` | 指定域名，需要先在管理后台添加并启用 |
| `customCode` | string | 否 | 自动生成 | 自定义短码，3-16位，支持字母/数字/`_`/`-` |
| `expiration` | string | 否 | `"permanent"` | 有效期，详见下方说明 |
| `passwordType` | string | 否 | `"none"` | 密码类型：`none` / `random` / `numeric` / `custom` |
| `customPassword` | string | 否 | `null` | 自定义密码值，与 passwordType 配合使用 |
| `maxVisits` | number | 否 | `null` | 最大访问次数，达到后自动禁用 |

---

## 5. 有效期说明

`expiration` 参数支持以下格式：

### 相对时间（数字+单位）

| 格式 | 示例 | 说明 |
|------|------|------|
| `1h` | `"1h"` | 1 小时后过期 |
| `12h` | `"12h"` | 12 小时后过期 |
| `24h` / `1d` | `"24h"` | 24 小时（1 天）后过期 |
| `7d` | `"7d"` | 7 天后过期 |
| `30d` | `"30d"` | 30 天后过期 |
| `90d` | `"90d"` | 90 天后过期 |
| `1y` | `"1y"` | 1 年后过期 |

### 绝对时间

传入 ISO 8601 日期字符串：

```json
{ "expiration": "2027-01-01T00:00:00.000Z" }
```

### 永久有效

```json
{ "expiration": "permanent" }
```

> **注意**：创建永久链接需要管理员授予权限。

---

## 6. 密码保护

通过 `passwordType` 和 `customPassword` 组合实现：

### 无密码（默认）

```json
{ "passwordType": "none" }
```

### 随机 6 位数字密码

不传 `customPassword`，服务端自动生成：

```json
{ "passwordType": "random" }
```

### 指定 6 位数字密码

```json
{ "passwordType": "numeric", "customPassword": "482917" }
```

不传 `customPassword` 时自动随机生成（同 `random`）。

### 自定义文本密码

```json
{ "passwordType": "custom", "customPassword": "MySecretPass123" }
```

> **提示**：返回结果中的 `plainPassword` 仅在创建时返回一次，创建后不可恢复查看。

---

## 7. 响应格式

### 成功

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

| 字段 | 说明 |
|------|------|
| `shortUrl` | 完整短链接地址 |
| `shortCode` | 短码 |
| `plainPassword` | 明文密码（仅在密码模式时返回） |
| `passwordType` | 数据库存储的密码类型：`NONE`/`RANDOM_NUMERIC`/`CUSTOM_TEXT` |
| `expiresAt` | 过期时间（仅在有过期时间时返回） |

### 错误

```json
{
  "ok": false,
  "error": "originalUrl 不能为空"
}
```

HTTP 状态码对应错误类型：

| 状态码 | 说明 |
|--------|------|
| `400` | 请求参数错误 |
| `401` | 缺少或无效的 API Key |
| `403` | 权限不足 |
| `500` | 服务端错误 |

---

## 8. 错误码

| HTTP 状态码 | error 消息 | 原因 |
|------------|-----------|------|
| `401` | 缺少 API Key | 未传入 `Authorization` 请求头 |
| `401` | 无效的 API Key | API Key 不存在或已被删除 |
| `400` | originalUrl 不能为空 | 未传入 `originalUrl` |
| `400` | 无效的 URL 格式 | URL 解析失败 |
| `400` | 仅支持 http/https 链接 | 协议不正确 |
| `400` | 无效的有效期格式 | expiration 格式无法解析 |
| `400` | 短码仅支持字母/数字/_-，3-16位 | customCode 格式不合法 |
| `400` | 该短码已被使用 | customCode 已被占用 |
| `400` | 6位数字密码必须为6位纯数字 | numeric 模式下 customPassword 不合法 |
| `400` | customPassword 不能为空 | custom 模式下未传入密码 |
| `403` | 无权限创建永久链接 | 用户无永久链接权限 |
| `500` | 创建失败 | 服务端异常 |

---

## 9. 完整示例

### 基本用法

```bash
curl -X POST https://your-domain.com/api/access \
  -H "Authorization: Bearer shorturl_abc123def456ghi789jkl" \
  -H "Content-Type: application/json" \
  -d '{
    "originalUrl": "https://example.com/very/long/url"
  }'
```

### 带有效期和密码

```bash
curl -X POST https://your-domain.com/api/access \
  -H "Authorization: Bearer shorturl_abc123def456ghi789jkl" \
  -H "Content-Type: application/json" \
  -d '{
    "originalUrl": "https://example.com/very/long/url",
    "name": "活动链接",
    "expiration": "7d",
    "passwordType": "numeric",
    "customPassword": "888888"
  }'
```

### 使用自定义短码和域名

```bash
curl -X POST https://your-domain.com/api/access \
  -H "Authorization: Bearer shorturl_abc123def456ghi789jkl" \
  -H "Content-Type: application/json" \
  -d '{
    "originalUrl": "https://example.com/very/long/url",
    "domain": "short.example.com",
    "customCode": "promo-2026"
  }'
```

### Python 示例

```python
import requests

API_KEY = "shorturl_abc123def456ghi789jkl"
BASE_URL = "https://your-domain.com"

resp = requests.post(
    f"{BASE_URL}/api/access",
    headers={"Authorization": f"Bearer {API_KEY}"},
    json={"originalUrl": "https://example.com/very/long/url"},
)
data = resp.json()
if data["ok"]:
    print(f"短链接: {data['data']['shortUrl']}")
else:
    print(f"错误: {data['error']}")
```

### JavaScript / Node.js 示例

```javascript
const API_KEY = "shorturl_abc123def456ghi789jkl";
const BASE_URL = "https://your-domain.com";

const resp = await fetch(`${BASE_URL}/api/access`, {
  method: "POST",
  headers: {
    "Authorization": `Bearer ${API_KEY}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ originalUrl: "https://example.com/very/long/url" }),
});
const data = await resp.json();
if (data.ok) {
  console.log(`短链接: ${data.data.shortUrl}`);
}
```

---

## 10. 最佳实践

1. **API Key 安全**：API Key 等同于密码，不要提交到代码仓库、不要暴露在客户端代码中
2. **定期轮换**：定期重新生成 API Key 降低泄露风险
3. **错误重试**：遇到 `500` 错误时实施指数退避重试策略
4. **合理设置有效期**：临时活动链接设置合理的过期时间，避免长期暴露
5. **使用密码保护**：敏感链接建议启用密码保护
6. **监控用量**：通过仪表盘跟踪各链接的访问情况
