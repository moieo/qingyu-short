import { NextResponse } from "next/server";
import type { NextRequest, NextFetchEvent } from "next/server";
import { jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import { writeSecurityLog } from "@/lib/security-logger";

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET 未设置，请在 .env 中配置");
}
const SECRET = new TextEncoder().encode(process.env.JWT_SECRET);

const protectedPaths = ["/dashboard", "/admin", "/api/admin"];
const authPaths = ["/login"];
const COOKIE_NAME = "session";
const MAX_AGE = 60 * 60 * 24 * 7;

interface JwtPayload {
  jti?: string;
  userId?: string;
  role?: string;
}

async function isSessionValid(token: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    const { jti } = payload as JwtPayload;
    if (!jti) return false;
    const session = await prisma.session.findUnique({
      where: { jti },
      select: { isActive: true },
    });
    if (!session || !session.isActive) return false;
    return true;
  } catch {
    return false;
  }
}

async function getSessionPayload(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    const jti = (payload as JwtPayload).jti;
    if (!jti) return null;
    const session = await prisma.session.findUnique({
      where: { jti },
      select: { isActive: true },
    });
    if (!session || !session.isActive) return null;
    return payload as JwtPayload;
  } catch {
    return null;
  }
}

let logEnabled: boolean | null = null;
let logLastChecked = 0;
const LOG_CACHE_TTL = 60_000;

async function isSecurityLogEnabled(): Promise<boolean> {
  if (logEnabled !== null && Date.now() - logLastChecked < LOG_CACHE_TTL) {
    return logEnabled;
  }
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "security_log_enabled" },
    });
    logEnabled = setting?.value === "true";
    logLastChecked = Date.now();
    return logEnabled;
  } catch {
    return false;
  }
}

function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("cf-connecting-ip") ||
    // @ts-expect-error - ip may exist on NextRequest at runtime
    request.ip ||
    "unknown"
  );
}

function getRealHost(request: NextRequest): string {
  return (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("x-original-host") ||
    request.headers.get("x-real-host") ||
    request.headers.get("x-host") ||
    request.headers.get("host") ||
    "unknown"
  );
}

function getPublicUrl(request: NextRequest): string {
  const proto = request.headers.get("x-forwarded-proto") || "https";
  const host = getRealHost(request);
  return `${proto}://${host}${request.nextUrl.pathname}${request.nextUrl.search}`;
}

function classifyAction(pathname: string): "access" | "api" | "login" | "logout" {
  if (pathname.startsWith("/api/auth/login")) return "login";
  if (pathname.startsWith("/api/auth/logout")) return "logout";
  if (pathname.startsWith("/api/")) return "api";
  return "access";
}

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(COOKIE_NAME)?.value;

  event.waitUntil(
    (async () => {
      try {
        if (!(await isSecurityLogEnabled())) return;

        let userPayload: JwtPayload | null = null;
        if (token) {
          userPayload = await getSessionPayload(token);
        }

        await writeSecurityLog({
          "@timestamp": new Date().toISOString(),
          event: {
            action: classifyAction(pathname),
            category: ["network", "web"],
          },
          source: { ip: getClientIp(request) },
          http: {
            request: {
              method: request.method,
              path: pathname,
              referer: request.headers.get("referer") || undefined,
            },
          },
          url: { full: getPublicUrl(request), path: pathname },
          user: userPayload
            ? {
                id: userPayload.userId,
                session: userPayload.jti,
              }
            : undefined,
          user_agent: {
            original: request.headers.get("user-agent") || undefined,
          },
          server: { domain: getRealHost(request) },
          observer: { product: "ShortURL", version: "0.1.0" },
          log: { level: "info", logger: "security" },
        });
      } catch {
        // logging must not block the request
      }
    })()
  );

  const isAuthPath = authPaths.includes(pathname);
  const isProtectedPath = protectedPaths.some((p) => pathname.startsWith(p));

  if (isAuthPath || isProtectedPath) {
    let valid = false;
    if (token) {
      valid = await isSessionValid(token);
    }

    if (isAuthPath && valid) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    if (isProtectedPath) {
      if (!valid) {
        const res = NextResponse.redirect(new URL("/login", request.url));
        res.cookies.set(COOKIE_NAME, "", { maxAge: 0, path: "/" });
        return res;
      }
      const res = NextResponse.next();
      res.cookies.set(COOKIE_NAME, token!, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: MAX_AGE,
      });
      return res;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico).*)"],
};
