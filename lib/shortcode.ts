import { nanoid } from "nanoid";

/** 生成 6 字符短码（字母数字） */
export function generateShortCode(length = 6): string {
  return nanoid(length);
}
