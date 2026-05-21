import { NextResponse } from "next/server";

const cacheHeaders = { "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate" };

/** 成功响应 */
export function success<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status, headers: cacheHeaders });
}

/** 错误响应 */
export function error(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status, headers: cacheHeaders });
}
