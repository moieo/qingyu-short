import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";

// 生产环境必须在 .env 中设置强随机 JWT_SECRET，使用默认值存在安全风险
const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || (() => { throw new Error("JWT_SECRET 未设置，请在 .env 中配置"); })()
);

const COOKIE_NAME = "session";

export interface SessionPayload {
  userId: string;
  email: string;
  role: string;
  jti?: string; // JWT ID — 自动生成
}

/** 签发 JWT（含 jti）并写入 httpOnly cookie，返回 jti */
export async function createSession(payload: SessionPayload): Promise<string> {
  const jti = randomUUID();
  const token = await new SignJWT({ ...payload, jti } as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .setJti(jti)
    .sign(SECRET);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return jti;
}

/** 验证 JWT 并返回 payload（含 jti） */
export async function verifySession(): Promise<SessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, SECRET);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

/** 获取当前 JWT 中的 jti */
export async function getCurrentJti(): Promise<string | null> {
  const session = await verifySession();
  return session?.jti || null;
}

/** 清除 session cookie */
export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
