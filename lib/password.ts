import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

/** 生成 6 位随机纯数字密码 */
export function generateNumericPassword(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/** bcrypt 哈希 */
export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS);
}

/** bcrypt 比对 */
export async function verifyPassword(
  plain: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
