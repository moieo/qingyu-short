import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  // 检查是否已有管理员
  const adminExists = await prisma.user.findFirst({
    where: { role: "ADMIN" },
  });

  if (adminExists) {
    console.log("管理员已存在，跳过种子数据");
    return;
  }

  // 创建默认管理员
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
    },
  });

  // 初始化系统设置
  await prisma.systemSetting.create({
    data: {
      key: "auto_cleanup_enabled",
      value: "true",
    },
  });

  console.log("种子数据写入完成");
  console.log("管理员账号: moe@moieo.net / admin123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
