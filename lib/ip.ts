import { headers } from "next/headers";

/** 从请求头中获取客户端真实 IP */
export function getClientIp(req?: Request): string {
  // 服务端组件/路由中传入 req 对象
  if (req) {
    return req.headers.get("x-real-ip")
      || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      || req.headers.get("realip")
      || req.headers.get("cf-connecting-ip")
      || "unknown";
  }
  // 客户端组件无法直接获取，返回空
  return "unknown";
}

/** 从 Next.js headers() 中获取 IP（用于服务端组件） */
export async function getServerIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip")
    || h.get("x-forwarded-for")?.split(",")[0]?.trim()
    || h.get("realip")
    || h.get("cf-connecting-ip")
    || "unknown";
}
