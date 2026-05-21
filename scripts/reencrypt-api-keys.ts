import { createCipheriv, createDecipheriv, randomBytes, createHash } from "crypto";
import { prisma } from "../lib/prisma";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;

function resolveKey(raw: string): Buffer {
  return createHash("sha256").update(raw).digest();
}

function decrypt(encrypted: string, key: Buffer): string {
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

function encrypt(plaintext: string, key: Buffer): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");
  return `${iv.toString("hex")}:${authTag}:${encrypted}`;
}

function getArgs() {
  const args = process.argv.slice(2);
  let oldKey: string | null = null;
  let newKey: string | null = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--old-key" && args[i + 1]) oldKey = args[++i];
    if (args[i] === "--new-key" && args[i + 1]) newKey = args[++i];
  }

  return { oldKey, newKey };
}

async function main() {
  let { oldKey, newKey } = getArgs();

  if (!oldKey) oldKey = process.env.OLD_KEY || null;
  if (!oldKey) {
    console.error("请提供旧密钥，方式：");
    console.error("  1) --old-key <key> 参数");
    console.error("  2) OLD_KEY 环境变量");
    console.error("  3) 先将旧密钥写入 .api_key_encryption_key 文件，然后执行脚本后输入新密钥");
    process.exit(1);
  }

  if (!newKey) newKey = process.env.NEW_KEY || null;
  if (!newKey) {
    const prompt = (await import("readline")).createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    newKey = await new Promise<string>((resolve) => {
      prompt.question("请输入新的加密密钥: ", (answer: string) => {
        prompt.close();
        resolve(answer.trim());
      });
    });
  }
  if (!newKey) { console.error("新密钥不能为空"); process.exit(1); }

  const oldKeyBuf = resolveKey(oldKey);
  const newKeyBuf = resolveKey(newKey);

  const users = await prisma.user.findMany({
    where: { apiKeyEncrypted: { not: null } },
    select: { id: true, email: true, apiKeyEncrypted: true },
  });

  if (users.length === 0) {
    console.log("没有需要重新加密的 API Key");
    return;
  }

  console.log(`找到 ${users.length} 个用户，正在重新加密...`);

  let success = 0, fail = 0;
  for (const user of users) {
    try {
      const plaintext = decrypt(user.apiKeyEncrypted!, oldKeyBuf);
      const reEncrypted = encrypt(plaintext, newKeyBuf);
      await prisma.user.update({
        where: { id: user.id },
        data: { apiKeyEncrypted: reEncrypted },
      });
      console.log(`  ✓ ${user.email}`);
      success++;
    } catch (e) {
      console.error(`  ✗ ${user.email}: ${e}`);
      fail++;
    }
  }

  console.log(`\n完成：成功 ${success}，失败 ${fail}`);
  if (success > 0) {
    console.log("提示：请更新 .api_key_encryption_key 文件或 API_KEY_ENCRYPTION_KEY 环境变量为新密钥");
  }
}

main()
  .catch((e) => { console.error("脚本失败:", e); process.exit(1); })
  .finally(() => prisma.$disconnect());
