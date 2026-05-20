// 种子数据脚本 (编译自 seed.ts)
// 首次启动时创建默认管理员和系统设置
/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const adminExists = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (adminExists) {
    console.log("管理员已存在，跳过种子数据");
    return;
  }

  const hashedPassword = await bcrypt.hash("admin123", 10);
  await prisma.user.create({
    data: {
      email: "moe@moieo.net",
      name: "管理员",
      password: hashedPassword,
      role: "ADMIN",
      canCreatePermanent: true,
      canCustomCode: true,
      canSetMaxVisits: true,
      canSetExpiration: true,
      canSetPassword: true,
      canSetNumericPwd: true,
      canSetTextPwd: true,
      canFullEdit: true,
    },
  });

  await prisma.systemSetting.upsert({
    where: { key: "auto_cleanup_enabled" },
    update: {},
    create: { key: "auto_cleanup_enabled", value: "true" },
  });

  console.log("种子数据写入完成");
  console.log("管理员账号: moe@moieo.net / admin123");
}

async function main() {
  const adminExists = await prisma.user.findFirst({ where: { role: "ADMIN" } });
  if (!adminExists) {
    await createAdmin();
  }

  // 默认模板（始终写入）
  await prisma.systemSetting.upsert({
    where: { key: "copy_template" },
    update: {},
    create: { key: "copy_template", value: "return `\n我向你分享了一个链接：${obj.url}\n${obj.password ? '密码：' + obj.password : ''}\n`" },
  });

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
