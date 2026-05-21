import { createCipheriv, createDecipheriv, randomBytes, createHash } from "crypto";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const KEY_FILE = resolve(process.cwd(), ".api_key_encryption_key");

function getEncryptionKey(): Buffer {
  let raw = process.env.API_KEY_ENCRYPTION_KEY;
  if (!raw) {
    if (existsSync(KEY_FILE)) {
      raw = readFileSync(KEY_FILE, "utf8").trim();
    } else {
      raw = randomBytes(32).toString("hex");
      writeFileSync(KEY_FILE, raw + "\n", { mode: 0o600 });
      console.log(`[api-key] 已自动生成加密密钥文件: ${KEY_FILE}`);
    }
  }
  return createHash("sha256").update(raw).digest();
}

export function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex");
}

export function encryptApiKey(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");
  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

export function decryptApiKey(encrypted: string): string {
  const key = getEncryptionKey();
  const parts = encrypted.split(":");
  if (parts.length !== 3) throw new Error("格式错误");
  const [ivHex, authTagHex, encryptedText] = parts;
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  let decrypted = decipher.update(encryptedText, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

export function maskApiKey(apiKey: string): string {
  if (apiKey.length <= 18) return apiKey.slice(0, 6) + "****" + apiKey.slice(-4);
  return apiKey.slice(0, 12) + "****" + apiKey.slice(-6);
}
