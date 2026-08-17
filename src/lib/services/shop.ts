import type { Prisma } from "@/generated/prisma/client";
import type { ShopStatus } from "@/generated/prisma/enums";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma/client";
import { TRANSACTION_OPTIONS } from "@/lib/prisma/transaction";
import { writeAuditLog } from "@/lib/services/audit";
import { notifyAdmins, notifyShop } from "@/lib/services/notification";
import {
  buildPaginated,
  DEFAULT_PAGE_SIZE,
  type Paginated,
} from "@/lib/services/pagination";
import type {
  ShopCreateInput,
  ShopProfileInput,
  ShopRegisterInput,
  ShopUpdateInput,
} from "@/lib/validations/shop";

export type ShopListItem = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  logoUrl: string | null;
  status: ShopStatus;
  rejectReason: string | null;
  isSelfRegistered: boolean;
  createdAt: Date;
  productCount: number;
  orderCount: number;
  ownerEmail: string | null;
};

type ListShopsParams = {
  query?: string;
  status?: ShopStatus | "ALL";
  page?: number;
  pageSize?: number;
};

/** Дэлгүүрийн жагсаалт — хайлт, төлвийн шүүлт, хуудаслалттай. */
export async function listShops({
  query = "",
  status = "ALL",
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: ListShopsParams): Promise<Paginated<ShopListItem>> {
  const where: Prisma.ShopWhereInput = {
    ...(status !== "ALL" ? { status } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { phone: { contains: query } },
            { email: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  // Тоолол болон жагсаалтыг зэрэг гүйцэтгэнэ
  const [total, shops] = await Promise.all([
    prisma.shop.count({ where }),
    prisma.shop.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        address: true,
        logoUrl: true,
        status: true,
        rejectReason: true,
        isSelfRegistered: true,
        createdAt: true,
        // N+1 үүсгэхгүйгээр холбогдох тоог нэг query-д авна
        _count: { select: { products: true, orders: true } },
        users: {
          where: { role: "SHOP" },
          orderBy: { createdAt: "asc" },
          take: 1,
          select: { email: true },
        },
      },
    }),
  ]);

  const items: ShopListItem[] = shops.map((shop) => ({
    id: shop.id,
    name: shop.name,
    phone: shop.phone,
    email: shop.email,
    address: shop.address,
    logoUrl: shop.logoUrl,
    status: shop.status,
    rejectReason: shop.rejectReason,
    isSelfRegistered: shop.isSelfRegistered,
    createdAt: shop.createdAt,
    productCount: shop._count.products,
    orderCount: shop._count.orders,
    ownerEmail: shop.users[0]?.email ?? null,
  }));

  return buildPaginated(items, total, page, pageSize);
}

/** Дэлгүүрийн төлвөөр ангилсан тоо — шүүлтүүрийн дэргэд харуулна. */
export async function countShopsByStatus(): Promise<
  Record<ShopStatus | "ALL", number>
> {
  const groups = await prisma.shop.groupBy({
    by: ["status"],
    _count: { _all: true },
  });

  const counts = {
    ALL: 0,
    PENDING: 0,
    ACTIVE: 0,
    INACTIVE: 0,
    REJECTED: 0,
  } satisfies Record<ShopStatus | "ALL", number>;

  for (const group of groups) {
    counts[group.status] = group._count._all;
    counts.ALL += group._count._all;
  }

  return counts;
}

/**
 * Дэлгүүр + түүнийг удирдах SHOP хэрэглэгчийг НЭГ transaction-д үүсгэнэ.
 * Аль нэг нь бүтэлгүйтвэл хоёулаа үүсэхгүй — эзэнгүй дэлгүүр үлдэхгүй.
 */
export async function createShop(
  input: ShopCreateInput,
  actorId: string,
): Promise<{ id: string }> {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.ownerEmail },
    select: { id: true },
  });

  if (existingUser) {
    throw new Error("Энэ имэйл хаягаар бүртгэл үүссэн байна.");
  }

  const passwordHash = await hashPassword(input.ownerPassword);

  return prisma.$transaction(async (tx) => {
    const shop = await tx.shop.create({
      data: {
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        address: input.address || null,
        logoUrl: input.logoUrl || null,
        status: "ACTIVE",
      },
      select: { id: true, name: true },
    });

    await tx.user.create({
      data: {
        name: input.ownerName,
        email: input.ownerEmail,
        phone: input.phone,
        passwordHash,
        role: "SHOP",
        shopId: shop.id,
      },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "SHOP_CREATED",
        entityType: "Shop",
        entityId: shop.id,
        metadata: { name: shop.name, ownerEmail: input.ownerEmail },
      },
      tx,
    );

    return { id: shop.id };
  }, TRANSACTION_OPTIONS);
}

/** Дэлгүүрийн мэдээлэл засах. */
export async function updateShop(
  input: ShopUpdateInput,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const shop = await tx.shop.update({
      where: { id: input.id },
      data: {
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        address: input.address || null,
        logoUrl: input.logoUrl || null,
      },
      select: { id: true, name: true },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "SHOP_UPDATED",
        entityType: "Shop",
        entityId: shop.id,
        metadata: { name: shop.name },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/**
 * Дэлгүүрийг идэвхжүүлэх / идэвхгүй болгох.
 * Идэвхгүй дэлгүүрийн хэрэглэгч нэвтэрч чадахгүй (auth.ts дотор шалгагдана).
 */
export async function setShopStatus(
  id: string,
  status: ShopStatus,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const shop = await tx.shop.update({
      where: { id },
      data: { status },
      select: { id: true, name: true },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "SHOP_UPDATED",
        entityType: "Shop",
        entityId: shop.id,
        metadata: { name: shop.name, status },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/** Шүүлтүүрийн сонголтод зориулсан хөнгөн жагсаалт (id + нэр). */
export async function listShopOptions(): Promise<
  { value: string; label: string }[]
> {
  const shops = await prisma.shop.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return shops.map((shop) => ({ value: shop.id, label: shop.name }));
}

// ─────────────────────────────────────────────────────────────
// ДЭЛГҮҮРИЙН ӨӨРИЙН ТОХИРГОО
// ─────────────────────────────────────────────────────────────

/** Дэлгүүрийн өөрийн профайл (тохиргооны хуудсанд). */
export async function getShopProfile(shopId: string) {
  return prisma.shop.findUnique({
    where: { id: shopId },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      address: true,
      logoUrl: true,
      status: true,
      createdAt: true,
      _count: { select: { products: true, orders: true } },
    },
  });
}

export type ShopProfile = NonNullable<
  Awaited<ReturnType<typeof getShopProfile>>
>;

/**
 * Дэлгүүр ӨӨРИЙН мэдээллээ засах.
 *
 * `shopId` нь ЗӨВХӨН session-ээс ирнэ — client-ээс ирсэн ID ашиглахгүй.
 * Мөн `status`-ыг энд өөрчлөхгүй: дэлгүүр өөрийгөө идэвхжүүлэх эрхгүй,
 * тэр нь зөвхөн админы эрх.
 */
export async function updateShopProfile(
  shopId: string,
  input: ShopProfileInput,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const result = await tx.shop.updateMany({
      where: { id: shopId },
      data: {
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        address: input.address || null,
        logoUrl: input.logoUrl || null,
      },
    });

    if (result.count === 0) {
      throw new Error("Дэлгүүр олдсонгүй.");
    }

    await writeAuditLog(
      {
        userId: actorId,
        action: "SHOP_UPDATED",
        entityType: "Shop",
        entityId: shopId,
        metadata: { name: input.name, phone: input.phone },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/** Зөвхөн логог шинэчлэх (зураг байршуулсны дараа). */
export async function updateShopLogo(
  shopId: string,
  logoUrl: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const result = await tx.shop.updateMany({
      where: { id: shopId },
      data: { logoUrl },
    });

    if (result.count === 0) {
      throw new Error("Дэлгүүр олдсонгүй.");
    }

    await writeAuditLog(
      {
        userId: actorId,
        action: "SHOP_UPDATED",
        entityType: "Shop",
        entityId: shopId,
        metadata: { logoUrl },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

// ─────────────────────────────────────────────────────────────
// ӨӨРӨӨ БҮРТГҮҮЛЭХ + АДМИНЫ БАТАЛГААЖУУЛАЛТ
// ─────────────────────────────────────────────────────────────

/**
 * Дэлгүүр өөрөө бүртгүүлэх (нээлттэй хуудаснаас).
 *
 * ЧУХАЛ: төлөв нь ҮРГЭЛЖ `PENDING` — client-ээс ирсэн ямар ч утга үүнийг
 * өөрчилж чадахгүй. Хэрэглэгчийн бүртгэл мөн `INACTIVE` тул админ
 * баталгаажуулах хүртэл нэвтэрч чадахгүй (auth.ts давхар шалгана).
 */
export async function registerShop(
  input: ShopRegisterInput,
): Promise<{ id: string }> {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.ownerEmail },
    select: { id: true },
  });

  if (existingUser) {
    throw new Error("Энэ имэйл хаягаар бүртгэл үүссэн байна.");
  }

  const passwordHash = await hashPassword(input.password);

  return prisma.$transaction(async (tx) => {
    const shop = await tx.shop.create({
      data: {
        name: input.name,
        phone: input.phone,
        email: input.ownerEmail,
        address: input.address || null,
        status: "PENDING",
        isSelfRegistered: true,
      },
      select: { id: true, name: true },
    });

    await tx.user.create({
      data: {
        name: input.ownerName,
        email: input.ownerEmail,
        phone: input.phone,
        passwordHash,
        role: "SHOP",
        status: "INACTIVE",
        shopId: shop.id,
      },
    });

    // Хүсэлт илгээгч нь нэвтрээгүй тул `userId` байхгүй
    await writeAuditLog(
      {
        action: "SHOP_REGISTERED",
        entityType: "Shop",
        entityId: shop.id,
        metadata: { name: shop.name, ownerEmail: input.ownerEmail },
      },
      tx,
    );

    await notifyAdmins(
      {
        type: "SHOP_REGISTERED",
        title: "Шинэ дэлгүүрийн хүсэлт",
        message: `${shop.name} — баталгаажуулалт хүлээгдэж байна.`,
        entityType: "Shop",
        entityId: shop.id,
      },
      tx,
    );

    return { id: shop.id };
  }, TRANSACTION_OPTIONS);
}

/**
 * Админ бүртгүүлэх хүсэлтийг шийдвэрлэнэ.
 *
 * Зөвшөөрвөл дэлгүүр ACTIVE, түүний SHOP хэрэглэгчид ACTIVE болж нэвтрэх
 * эрхтэй болно. Татгалзвал REJECTED — хэрэглэгч нэвтрэхгүй хэвээр.
 */
export async function decideShopRegistration(
  shopId: string,
  decision: "APPROVE" | "REJECT",
  reason: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const shop = await tx.shop.findUnique({
      where: { id: shopId },
      select: { id: true, name: true, status: true },
    });

    if (!shop) throw new Error("Дэлгүүр олдсонгүй.");

    if (shop.status !== "PENDING") {
      throw new Error("Энэ хүсэлт аль хэдийн шийдвэрлэгдсэн байна.");
    }

    const approved = decision === "APPROVE";

    await tx.shop.update({
      where: { id: shop.id },
      data: {
        status: approved ? "ACTIVE" : "REJECTED",
        rejectReason: approved ? null : reason || "Шалтгаан заагаагүй",
        approvedAt: approved ? new Date() : null,
      },
    });

    // Дэлгүүрийн бүх хэрэглэгчийн нэвтрэх эрхийг зэрэг тохируулна
    await tx.user.updateMany({
      where: { shopId: shop.id, role: "SHOP" },
      data: { status: approved ? "ACTIVE" : "INACTIVE" },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: approved ? "SHOP_APPROVED" : "SHOP_REJECTED",
        entityType: "Shop",
        entityId: shop.id,
        metadata: { name: shop.name, ...(approved ? {} : { reason }) },
      },
      tx,
    );

    // Дэлгүүрийн хэрэглэгчид мэдэгдэнэ (нэвтэрсний дараа харагдана)
    await notifyShop(
      shop.id,
      approved
        ? {
            type: "SHOP_APPROVED",
            title: "Бүртгэл баталгаажлаа",
            message: "Таны дэлгүүр идэвхжлээ. Одоо захиалга үүсгэх боломжтой.",
            entityType: "Shop",
            entityId: shop.id,
          }
        : {
            type: "SHOP_REJECTED",
            title: "Бүртгэл татгалзагдлаа",
            message: reason || "Шалтгаан заагаагүй",
            entityType: "Shop",
            entityId: shop.id,
          },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}
