import Link from "next/link";

const methodColors: Record<string, string> = {
  POST: "text-blue-600 dark:text-blue-400",
};

export default function ApiDocsPage() {
  return (
    <div className="min-h-screen bg-zinc-50 pb-8 dark:bg-zinc-950">
      <div className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 mb-4">
          ← 返回仪表盘
        </Link>
        <h1 className="text-xl font-bold sm:text-2xl text-zinc-900 dark:text-zinc-100">API 接入文档</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          使用 API Key 通过 HTTP 接口创建短链接。所有接口返回 <code className="rounded bg-zinc-200 px-1 py-0.5 text-xs dark:bg-zinc-800">{'{ "ok": true, "data": ... }'}</code> 格式。
        </p>

        {/* 先决条件 */}
        <div className="mt-6 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">先决条件</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            在设置页生成 API Key，调用时在请求头中携带 <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs break-all dark:bg-zinc-800">Authorization: Bearer &lt;your-api-key&gt;</code>。
          </p>
        </div>

        {/* 创建短链接 */}
        <div className="mt-6 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex items-start gap-3">
            <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-mono font-bold ${methodColors["POST"]} bg-zinc-100 dark:bg-zinc-800`}>
              POST
            </span>
            <div className="min-w-0 flex-1">
              <code className="break-all text-sm text-zinc-900 dark:text-zinc-100">/api/access</code>
              <p className="mt-0.5 text-xs text-zinc-500">创建短链接</p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-zinc-500 mb-1">请求体</p>
              <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-zinc-50 p-3 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{`{
  "originalUrl": "https://...",
  "expiration": "7d",
  "passwordType": "none",
  "customPassword": "123456"
}`}</pre>
              <p className="mt-1 text-xs text-zinc-400">参数说明：originalUrl 必填，expiration 可选（1h/12h/24h/7d/30d/90d/1y/permanent/ISO日期），passwordType 可选（none/random/numeric/custom），customPassword 在 numeric/custom 时必填</p>
            </div>
            <div>
              <p className="text-xs font-medium text-zinc-500 mb-1">响应</p>
              <pre className="overflow-x-auto rounded bg-zinc-50 p-3 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{`{
  "shortUrl": "http://.../abc",
  "shortCode": "abc",
  "plainPassword": "482917",
  "passwordType": "RANDOM_NUMERIC",
  "expiresAt": "2026-..."
}`}</pre>
              <p className="mt-1 text-xs text-zinc-400">plainPassword 仅在密码模式时返回，expiresAt 仅在有有效期时返回</p>
            </div>
          </div>

          <div className="mt-3 rounded bg-zinc-50 p-3 dark:bg-zinc-800">
            <p className="text-xs font-medium text-zinc-500 mb-1">curl 示例</p>
            <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded bg-zinc-100 p-3 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{`curl -X POST https://your-domain.com/api/access \\
  -H "Authorization: Bearer <key>" \\
  -H "Content-Type: application/json" \\
  -d '{"originalUrl":"https://example.com"}'`}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
