import type { Prisma } from "@/generated/prisma/client";
import type { UserRole, UserStatus } from "@/generated/prisma/enums";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma/client";
import { TRANSACTION_OPTIONS } from "@/lib/prisma/transaction";
import { writeAuditLog } from "@/lib/services/audit";
import {
  buildPaginated,
  DEFAULT_PAGE_SIZE,
  type Paginated,
} from "@/lib/services/pagination";
import type {
  UserPasswordResetInput,
  UserUpdateInput,
} from "@/lib/validations/user";

/**
 * Хэрэглэгчийн удирдлага — ЗӨВХӨН ADMIN ашиглана.
 * Эрхийн шалгалт дуудаж буй хуудас/action дээр хийгдэнэ.
 *
 * ЧУХАЛ: `passwordHash`-ыг ХЭЗЭЭ Ч буцаахгүй. Нууц үг нь bcrypt-ээр
 * эргэлт буцалтгүй hash хийгддэг тул түүнийг "харах" боломж БАЙХГҮЙ —
 * зөвхөн шинээр тохируулах боломжтой (`resetUserPassword`).
 */

export type UserListItem = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: UserStatus;
  imageUrl: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  /** SHOP хэрэглэгчийн харьяа дэлгүүр */
  shopId: string | null;
  shopName: string | null;
  /** DRIVER хэрэглэгчийн жолоочийн бичлэг */
  driverId: string | null;
  /** Устгахад саад болох холбоотой өгөгдөл байгаа эсэх */
  relatedOrderCount: number;
  relatedDeliveryCount: number;
};

type ListUsersParams = {
  query?: string;
  role?: UserRole | "ALL";
  status?: UserStatus | "ALL";
  page?: number;
  pageSize?: number;
};

export async function listUsers({
  query = "",
  role = "ALL",
  status = "ALL",
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: ListUsersParams): Promise<Paginated<UserListItem>> {
  const where: Prisma.UserWhereInput = {
    ...(role !== "ALL" ? { role } : {}),
    ...(status !== "ALL" ? { status } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { email: { contains: query, mode: "insensitive" as const } },
            { phone: { contains: query } },
            {
              shop: { name: { contains: query, mode: "insensitive" as const } },
            },
          ],
        }
      : {}),
  };

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        imageUrl: true,
        lastLoginAt: true,
        createdAt: true,
        shopId: true,
        shop: { select: { name: true, _count: { select: { orders: true } } } },
        driver: {
          select: { id: true, _count: { select: { deliveries: true } } },
        },
      },
    }),
  ]);

  const items: UserListItem[] = users.map((user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    imageUrl: user.imageUrl,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    shopId: user.shopId,
    shopName: user.shop?.name ?? null,
    driverId: user.driver?.id ?? null,
    relatedOrderCount: user.shop?._count.orders ?? 0,
    relatedDeliveryCount: user.driver?._count.deliveries ?? 0,
  }));

  return buildPaginated(items, total, page, pageSize);
}

/** Эрхээр ангилсан тоо (табны дэргэд). */
export async function countUsersByRole(): Promise<
  Record<UserRole | "ALL", number>
> {
  const groups = await prisma.user.groupBy({
    by: ["role"],
    _count: { _all: true },
  });

  const counts = { ALL: 0, ADMIN: 0, SHOP: 0, DRIVER: 0 } satisfies Record<
    UserRole | "ALL",
    number
  >;

  for (const group of groups) {
    counts[group.role] = group._count._all;
    counts.ALL += group._count._all;
  }

  return counts;
}

/**
 * Хэрэглэгчийн мэдээлэл засах (нэр, имэйл, утас, төлөв).
 *
 * `role`-ыг ЭНД өөрчлөхгүй — эрх солих нь Shop/Driver холбоосыг эвдэх тул
 * тусад нь зориудаар хийх ёстой үйлдэл.
 */
export async function updateUser(
  input: UserUpdateInput,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const current = await tx.user.findUnique({
      where: { id: input.id },
      select: { id: true, email: true, role: true, driver: { select: { id: true } } },
    });

    if (!current) throw new Error("Хэрэглэгч олдсонгүй.");

    // Имэйл давхцахаас сэргийлнэ (unique constraint-ийг урьдчилан барина)
    if (input.email !== current.email) {
      const taken = await tx.user.findUnique({
        where: { email: input.email },
        select: { id: true },
      });
      if (taken) throw new Error("Энэ имэйл хаягаар бүртгэл үүссэн байна.");
    }

    // Админ өөрийгөө идэвхгүй болгож, системээс түгжигдэхээс сэргийлнэ
    if (input.id === actorId && input.status === "INACTIVE") {
      throw new Error("Өөрийн бүртгэлээ идэвхгүй болгох боломжгүй.");
    }

    await tx.user.update({
      where: { id: current.id },
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone || null,
        status: input.status,
      },
    });

    // Жолоочийн нэр/утас нь Driver дээр давхар хадгалагддаг тул ижилтгэнэ
    if (current.driver) {
      await tx.driver.update({
        where: { id: current.driver.id },
        data: { name: input.name, ...(input.phone ? { phone: input.phone } : {}) },
      });
    }

    await writeAuditLog(
      {
        userId: actorId,
        action: "USER_UPDATED",
        entityType: "User",
        entityId: current.id,
        metadata: { name: input.name, email: input.email, status: input.status },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/**
 * Админ хэрэглэгчийн нууц үгийг ШИНЭЭР тохируулна.
 *
 * ЖИЧ: хуучин нууц үгийг харах боломжгүй (bcrypt hash нь эргэлт буцалтгүй).
 * Тиймээс "нууц үг харах" биш "нууц үг шинэчлэх" үйлдэл хийгдэнэ. Шинэ
 * нууц үгийг админ өөрөө оруулж, хэрэглэгчдээ дамжуулна.
 */
export async function resetUserPassword(
  input: UserPasswordResetInput,
  actorId: string,
): Promise<{ email: string }> {
  const user = await prisma.user.findUnique({
    where: { id: input.id },
    select: { id: true, email: true, name: true },
  });

  if (!user) throw new Error("Хэрэглэгч олдсонгүй.");

  const passwordHash = await hashPassword(input.newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    // Шинэ нууц үгийг audit-д БИЧИХГҮЙ — зөвхөн үйлдлийн баримт үлдэнэ
    await writeAuditLog(
      {
        userId: actorId,
        action: "USER_PASSWORD_RESET",
        entityType: "User",
        entityId: user.id,
        metadata: { email: user.email },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);

  return { email: user.email };
}

// ─────────────────────────────────────────────────────────────
// УСТГАХ
// ─────────────────────────────────────────────────────────────

/**
 * Жолоочийг устгах.
 *
 * Хүргэлтийн түүхтэй жолоочийг УСТГАХГҮЙ — санхүү, аудитын мөрдөх
 * чадвар алдагдана (DB түвшинд ч Restrict тавигдсан). Тэр тохиолдолд
 * "идэвхгүй болгох"-ыг санал болгоно.
 */
export async function deleteDriver(
  driverId: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const driver = await tx.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        name: true,
        userId: true,
        _count: { select: { deliveries: true } },
      },
    });

    if (!driver) throw new Error("Жолооч олдсонгүй.");

    if (driver._count.deliveries > 0) {
      throw new Error(
        `Энэ жолооч ${driver._count.deliveries} хүргэлтийн түүхтэй тул устгах боломжгүй. Оронд нь идэвхгүй болгоно уу.`,
      );
    }

    await writeAuditLog(
      {
        userId: actorId,
        action: "DRIVER_DELETED",
        entityType: "Driver",
        entityId: driver.id,
        metadata: { name: driver.name },
      },
      tx,
    );

    // Driver.user нь Cascade тул User устгахад Driver мөн устана
    await tx.user.delete({ where: { id: driver.userId } });
  }, TRANSACTION_OPTIONS);
}

/**
 * Дэлгүүрийг устгах.
 *
 * Захиалгын түүхтэй дэлгүүрийг устгахгүй. Захиалгагүй бол бараа,
 * хэрэглэгч, үнийн дүрэм нь cascade-аар цуг устана.
 */
export async function deleteShop(
  shopId: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const shop = await tx.shop.findUnique({
      where: { id: shopId },
      select: {
        id: true,
        name: true,
        _count: { select: { orders: true, products: true } },
      },
    });

    if (!shop) throw new Error("Дэлгүүр олдсонгүй.");

    if (shop._count.orders > 0) {
      throw new Error(
        `Энэ дэлгүүр ${shop._count.orders} захиалгын түүхтэй тул устгах боломжгүй. Оронд нь идэвхгүй болгоно уу.`,
      );
    }

    await writeAuditLog(
      {
        userId: actorId,
        action: "SHOP_DELETED",
        entityType: "Shop",
        entityId: shop.id,
        metadata: { name: shop.name, productCount: shop._count.products },
      },
      tx,
    );

    // Дэлгүүрийн хэрэглэгчид нь `onDelete: SetNull` тул үлдэнэ —
    // эзэнгүй SHOP бүртгэл үлдэхээс сэргийлж гараар устгана
    await tx.user.deleteMany({ where: { shopId: shop.id, role: "SHOP" } });
    await tx.shop.delete({ where: { id: shop.id } });
  }, TRANSACTION_OPTIONS);
}
