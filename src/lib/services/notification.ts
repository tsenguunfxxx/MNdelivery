import type { Prisma } from "@/generated/prisma/client";
import type { NotificationType } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma/client";

type NotificationInput = {
  type: NotificationType;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
};

/**
 * Мэдэгдэл үүсгэх туслах давхарга.
 *
 * Одоогоор зөвхөн DB-д хадгална. Ирээдүйд SMS / Push нэмэхэд ЗӨВХӨН энэ
 * файлыг өргөтгөнө — дуудаж буй код өөрчлөгдөхгүй.
 */

async function createFor(
  userIds: string[],
  input: NotificationInput,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  if (userIds.length === 0) return;

  const db = tx ?? prisma;

  await db.notification.createMany({
    data: userIds.map((userId) => ({
      userId,
      type: input.type,
      title: input.title,
      message: input.message,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
    })),
  });
}

/** Бүх идэвхтэй админд мэдэгдэнэ. */
export async function notifyAdmins(
  input: NotificationInput,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const db = tx ?? prisma;

  const admins = await db.user.findMany({
    where: { role: "ADMIN", status: "ACTIVE" },
    select: { id: true },
  });

  await createFor(
    admins.map((admin) => admin.id),
    input,
    tx,
  );
}

/** Тухайн дэлгүүрийн бүх хэрэглэгчид мэдэгдэнэ. */
export async function notifyShop(
  shopId: string,
  input: NotificationInput,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const db = tx ?? prisma;

  const users = await db.user.findMany({
    where: { shopId, role: "SHOP", status: "ACTIVE" },
    select: { id: true },
  });

  await createFor(
    users.map((user) => user.id),
    input,
    tx,
  );
}

/** Жолоочид мэдэгдэнэ. */
export async function notifyDriver(
  driverId: string,
  input: NotificationInput,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const db = tx ?? prisma;

  const driver = await db.driver.findUnique({
    where: { id: driverId },
    select: { userId: true },
  });

  if (!driver) return;

  await createFor([driver.userId], input, tx);
}

export type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  entityId: string | null;
  isRead: boolean;
  createdAt: Date;
};

/** Хэрэглэгчийн сүүлийн мэдэгдлүүд + уншаагүйн тоо. */
export async function getNotifications(
  userId: string,
  limit = 15,
): Promise<{ items: NotificationItem[]; unreadCount: number }> {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        entityId: true,
        isRead: true,
        createdAt: true,
      },
    }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  return { items, unreadCount };
}

/** Бүх мэдэгдлийг уншсан болгох. */
export async function markAllNotificationsRead(userId: string): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
}

