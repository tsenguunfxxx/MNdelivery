import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Prisma Client singleton.
 *
 * Neon PostgreSQL-тэй `@prisma/adapter-pg` driver adapter-ээр холбогдоно.
 * Serverless орчинд DATABASE_URL нь **pooled** холболт байх ёстой
 * (хостын нэрэнд "-pooler" орсон байдаг).
 *
 * Dev горимд hot-reload бүрт шинэ холболт үүсэхээс сэргийлж globalThis-д кэшилнэ.
 */

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL тохируулагдаагүй байна. .env файлаа шалгана уу.",
  );
}

function createPrismaClient() {
  const adapter = new PrismaPg({ connectionString });

  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["warn", "error"]
        : ["error"],
  });
}

type PrismaClientSingleton = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined;
};

export const prisma: PrismaClientSingleton =
  globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
