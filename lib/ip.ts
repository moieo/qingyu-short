import { headers } from "next/headers";

/** 从请求头中获取客户端真实 IP（优先代理头） */
export function getClientIp(req?: Request): string {
  if (req) {
    return getIpFromHeaders({
      get: (name: string) => req.headers.get(name),
    });
  }
  return "unknown";
}

/** 从 Next.js headers() 中获取 IP（用于服务端组件） */
export async function getServerIp(): Promise<string> {
  const h = await headers();
  return getIpFromHeaders(h);
}

function getIpFromHeaders(h: { get: (name: string) => string | null }): string {
  // 按优先级依次检查代理头
  return h.get("x-real-ip")
    || h.get("x-forwarded-for")?.split(",")[0]?.trim()
    || h.get("realip")
    || h.get("cf-connecting-ip")
    || h.get("x-client-ip")
    || h.get("x-cluster-client-ip")
    || h.get("forwarded")?.split(";")[0]?.split("=")[1]?.trim()
    || "unknown";
}
