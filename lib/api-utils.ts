import { NextResponse } from "next/server";

/** 成功响应 */
export function success<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

/** 错误响应 */
export function error(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status });
}
