# 安全模型

## 认证

- JWT (HS256) 签发，7 天有效期
- 每个 JWT 包含唯一 `jti`（JWT ID），可在服务端逐条撤销
- httpOnly + SameSite=Lax Cookie 存储
- 生产环境强制 Secure 标志

## 频率限制

| 接口 | 限制 | 位置 |
|------|------|------|
| `POST /api/auth/login` | 每 IP 每分钟 5 次 | `app/api/auth/login/route.ts` |
| `POST /api/urls/[code]/verify` | 每 IP+Code 每分钟 10 次 | `app/api/urls/[code]/verify/route.ts` |

实现：内存 Map，`lib/rate-limit.ts`。每分钟清理过期条目。

## 输入验证

| 字段 | 验证规则 |
|------|---------|
| `originalUrl`（创建） | `new URL()` 解析，仅允许 http/https |
| `originalUrl`（更新） | 同上 |
| `name` | 最长 50 字符 |
| `note` | 最长 50 字符 |
| `originalUrl` | 最长 2048 字符 |
| `shortCode` | 正则 `/^[a-zA-Z0-9_-]{3,16}$/` |
| 数字密码 | 正则 `/^\d{6}$/` |

## 防 XSS

- JWT 存储于 httpOnly cookie，JS 无法读取
- 复制模板（`copy_template`）代码编辑器**禁止**使用以下 API：
  - `document`, `window`, `globalThis`, `location`, `navigator`
  - `fetch`, `XMLHttpRequest`, `eval`, `Function`
  - `localStorage`, `sessionStorage`, `indexedDB`
  - `setTimeout`, `setInterval`, `Worker`

验证位于 `components/ui/code-editor.tsx`。

## 访问控制

- **中间层**：`proxy.ts` 检查 JWT + 数据库 session 活跃状态
- **API 层**：每个路由单独验证角色和权限
- **软删除**：用户被删除时，所有活跃 session 立即失效，API Key 被清除
- **管理员操作**：确保至少保留一个管理员，无法删除/降级最后一名管理员

## 数据保护

- 密码：bcrypt（10 轮）哈希存储
- 明文密码：仅在创建时返回一次；GET 列表/详情/更新接口**不**返回 `plainPassword`
- API Key：
  - 存储：`apiKeyHash`（SHA-256）用于查询，`apiKeyEncrypted`（AES-256-GCM）用于展示
  - 默认仅显示掩码（如 `shorturl_abc1****89jkl`），需输入登录密码方可解密查看完整 Key
  - 查询接口（`POST /api/access`）通过 hash 匹配，无需解密
  - 清除方式：用户删除 API Key 或软删除账号时自动清除所有字段
  - 加密密钥优先级：
    1. 环境变量 `API_KEY_ENCRYPTION_KEY`（用于 Docker/K8s 注入场景）
    2. 项目根目录 `.api_key_encryption_key` 文件（首次启动自动生成 32 字节随机 hex，已加入 `.gitignore`）
    3. 上述均不存在时首次调用自动创建密钥文件
- HTTP 响应头：`Cache-Control: no-store, no-cache, must-revalidate`

### 迁移已有 API Key

如果升级前已有 API Key 存储在 `apiKey` 明文字段中，运行以下脚本将其迁移到新格式：

```bash
npx tsx scripts/migrate-api-keys.ts
```

密钥会自动从 `.api_key_encryption_key` 文件或 `API_KEY_ENCRYPTION_KEY` 环境变量读取。迁移完成后确认无误，可手动从数据库清除 `apiKey` 明文字段。

### 更换加密密钥

如果需要更换加密密钥（例如密钥泄露或定期轮换），使用重新加密脚本：

```bash
# 方式一：命令行参数
npx tsx scripts/reencrypt-api-keys.ts --old-key <旧密钥> --new-key <新密钥>

# 方式二：环境变量
OLD_KEY=<旧密钥> NEW_KEY=<新密钥> npx tsx scripts/reencrypt-api-keys.ts

# 方式三：旧密钥在文件里，新密钥交互式输入
npx tsx scripts/reencrypt-api-keys.ts
```

完成后更新 `.api_key_encryption_key` 文件或 `API_KEY_ENCRYPTION_KEY` 环境变量为新密钥。

## 安全审计日志

基于 Next.js 中间件的 ISO 27001:2022 Annex A 8.15 合规日志。

```bash
# 配置
SECURITY_LOG_DIR="logs/security"   # 默认路径
```

- 格式：JSON Lines，按天分文件
- 字段：时间戳、事件类型、源 IP、HTTP 方法、路径、用户 ID、Session ID、UA、域名
- 管理：管理员可在系统设置页面开关

## 生产环境检查清单

- [ ] `JWT_SECRET` 已设置为 64 位随机 hex
- [ ] 首次启动后确认 `.api_key_encryption_key` 文件已生成（或通过 `API_KEY_ENCRYPTION_KEY` 环境变量注入）
- [ ] 默认管理员密码已修改
- [ ] 配置了 HTTPS（反向代理）
- [ ] 已开启安全审计日志
- [ ] 数据库定期备份
- [ ] 关注依赖安全更新
