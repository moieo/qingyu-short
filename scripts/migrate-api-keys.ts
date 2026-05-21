import { prisma } from "../lib/prisma";
import { hashApiKey, encryptApiKey } from "../lib/api-key";

async function main() {
  console.log("开始迁移 API Key...");

  const users = await prisma.user.findMany({
    where: {
      apiKey: { not: null },
      apiKeyHash: null,
    },
  });

  if (users.length === 0) {
    console.log("没有需要迁移的 API Key");
    return;
  }

  console.log(`找到 ${users.length} 个需要迁移的用户`);

  for (const user of users) {
    const key = user.apiKey!;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        apiKeyHash: hashApiKey(key),
        apiKeyEncrypted: encryptApiKey(key),
      },
    });
    console.log(`  ✓ ${user.email} 已迁移`);
  }

  console.log("迁移完成！");
  console.log("提示：确认无误后可以手动清理 apiKey 字段（明文）");
}

main()
  .catch((e) => {
    console.error("迁移失败:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
