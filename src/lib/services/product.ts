import type { Prisma } from "@/generated/prisma/client";
import type { ProductStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma/client";
import { TRANSACTION_OPTIONS } from "@/lib/prisma/transaction";
import { writeAuditLog } from "@/lib/services/audit";
import {
  buildPaginated,
  DEFAULT_PAGE_SIZE,
  type Paginated,
} from "@/lib/services/pagination";
import type {
  ProductCreateInput,
  ProductUpdateInput,
  StockAdjustInput,
} from "@/lib/validations/product";

export type ProductListItem = {
  id: string;
  name: string;
  sku: string;
  description: string | null;
  price: number;
  stock: number;
  lowStockThreshold: number;
  imageUrl: string | null;
  status: ProductStatus;
  createdAt: Date;
  shopName?: string;
};

export type ProductStockFilter = "ALL" | "ACTIVE" | "INACTIVE" | "LOW_STOCK";

type ListProductsParams = {
  /** ЗААВАЛ session-оос ирнэ. Админ бүх дэлгүүрийг харахад `null` дамжуулна. */
  shopId: string | null;
  query?: string;
  filter?: ProductStockFilter;
  page?: number;
  pageSize?: number;
};

/**
 * Барааны жагсаалт.
 *
 * `shopId` өгөгдсөн бол зөвхөн тухайн дэлгүүрийн бараа буцна — өөр дэлгүүрийн
 * бараа ямар ч тохиолдолд харагдахгүй.
 */
export async function listProducts({
  shopId,
  query = "",
  filter = "ALL",
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: ListProductsParams): Promise<Paginated<ProductListItem>> {
  const where: Prisma.ProductWhereInput = {
    ...(shopId ? { shopId } : {}),
    ...(filter === "ACTIVE" ? { status: "ACTIVE" as const } : {}),
    ...(filter === "INACTIVE" ? { status: "INACTIVE" as const } : {}),
    ...(filter === "LOW_STOCK"
      ? {
          status: "ACTIVE" as const,
          // Багана хоорондын харьцуулалт: stock <= lowStockThreshold
          stock: { lte: prisma.product.fields.lowStockThreshold },
        }
      : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { sku: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        sku: true,
        description: true,
        price: true,
        stock: true,
        lowStockThreshold: true,
        imageUrl: true,
        status: true,
        createdAt: true,
        shop: { select: { name: true } },
      },
    }),
  ]);

  const items: ProductListItem[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    sku: product.sku,
    description: product.description,
    price: product.price,
    stock: product.stock,
    lowStockThreshold: product.lowStockThreshold,
    imageUrl: product.imageUrl,
    status: product.status,
    createdAt: product.createdAt,
    shopName: product.shop.name,
  }));

  return buildPaginated(items, total, page, pageSize);
}

export type ProductCounts = {
  all: number;
  active: number;
  inactive: number;
  lowStock: number;
};

/** Шүүлтүүрийн дэргэд харуулах тоонууд. */
export async function countProducts(
  shopId: string | null,
): Promise<ProductCounts> {
  const scope: Prisma.ProductWhereInput = shopId ? { shopId } : {};

  const [groups, lowStock] = await Promise.all([
    prisma.product.groupBy({
      by: ["status"],
      where: scope,
      _count: { _all: true },
    }),
    prisma.product.count({
      where: {
        ...scope,
        status: "ACTIVE",
        stock: { lte: prisma.product.fields.lowStockThreshold },
      },
    }),
  ]);

  const active = groups.find((g) => g.status === "ACTIVE")?._count._all ?? 0;
  const inactive =
    groups.find((g) => g.status === "INACTIVE")?._count._all ?? 0;

  return { all: active + inactive, active, inactive, lowStock };
}

/** Prisma-гийн давхардсан утгын алдааг монгол мессеж болгоно. */
function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "P2002"
  );
}

/** Шинэ бараа бүртгэх. SKU нь тухайн дэлгүүрийн хүрээнд давхцахгүй. */
export async function createProduct(
  input: ProductCreateInput,
  shopId: string,
  actorId: string,
): Promise<{ id: string }> {
  try {
    return await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          shopId,
          name: input.name,
          sku: input.sku,
          description: input.description || null,
          price: input.price,
          stock: input.stock,
          lowStockThreshold: input.lowStockThreshold,
          imageUrl: input.imageUrl || null,
          status: "ACTIVE",
        },
        select: { id: true, name: true, sku: true, stock: true },
      });

      await writeAuditLog(
        {
          userId: actorId,
          action: "PRODUCT_CREATED",
          entityType: "Product",
          entityId: product.id,
          metadata: {
            name: product.name,
            sku: product.sku,
            initialStock: product.stock,
          },
        },
        tx,
      );

      return { id: product.id };
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new Error("Энэ SKU кодтой бараа аль хэдийн бүртгэгдсэн байна.");
    }
    throw error;
  }
}

/**
 * Барааны мэдээлэл засах.
 *
 * `updateMany` + `shopId` ашигласнаар өөр дэлгүүрийн барааны ID илгээсэн ч
 * ямар ч мөр өөрчлөгдөхгүй (IDOR хамгаалалт).
 */
export async function updateProduct(
  input: ProductUpdateInput,
  shopId: string,
  actorId: string,
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      const result = await tx.product.updateMany({
        where: { id: input.id, shopId },
        data: {
          name: input.name,
          sku: input.sku,
          description: input.description || null,
          price: input.price,
          lowStockThreshold: input.lowStockThreshold,
          imageUrl: input.imageUrl || null,
        },
      });

      if (result.count === 0) {
        throw new Error("Та энэ бараанд хандах эрхгүй байна.");
      }

      await writeAuditLog(
        {
          userId: actorId,
          action: "PRODUCT_UPDATED",
          entityType: "Product",
          entityId: input.id,
          metadata: { name: input.name, sku: input.sku, price: input.price },
        },
        tx,
      );
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new Error("Энэ SKU кодтой бараа аль хэдийн бүртгэгдсэн байна.");
    }
    throw error;
  }
}

/** Барааг идэвхжүүлэх / идэвхгүй болгох. */
export async function setProductStatus(
  id: string,
  status: ProductStatus,
  shopId: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const result = await tx.product.updateMany({
      where: { id, shopId },
      data: { status },
    });

    if (result.count === 0) {
      throw new Error("Та энэ бараанд хандах эрхгүй байна.");
    }

    await writeAuditLog(
      {
        userId: actorId,
        action: "PRODUCT_UPDATED",
        entityType: "Product",
        entityId: id,
        metadata: { status },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/**
 * Үлдэгдэл өөрчлөх.
 *
 * Хасах үйлдлийг **нөхцөлт `updateMany`**-ээр гүйцэтгэнэ:
 * `where: { stock: { gte: quantity } }` — ингэснээр хоёр хүн зэрэг хассан ч
 * үлдэгдэл 0-ээс доош ОРОХГҮЙ (race condition-оос хамгаална).
 */
export async function adjustStock(
  input: StockAdjustInput,
  shopId: string,
  actorId: string,
): Promise<{ stock: number }> {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: { id: input.productId, shopId },
      select: { id: true, name: true, sku: true, stock: true },
    });

    if (!product) {
      throw new Error("Та энэ бараанд хандах эрхгүй байна.");
    }

    let updated: number;

    if (input.mode === "INCREASE") {
      const result = await tx.product.update({
        where: { id: product.id },
        data: { stock: { increment: input.quantity } },
        select: { stock: true },
      });
      updated = result.stock;
    } else if (input.mode === "DECREASE") {
      const result = await tx.product.updateMany({
        where: { id: product.id, shopId, stock: { gte: input.quantity } },
        data: { stock: { decrement: input.quantity } },
      });

      if (result.count === 0) {
        throw new Error("Барааны үлдэгдэл хүрэлцэхгүй байна.");
      }

      updated = product.stock - input.quantity;
    } else {
      const result = await tx.product.update({
        where: { id: product.id },
        data: { stock: input.quantity },
        select: { stock: true },
      });
      updated = result.stock;
    }

    await writeAuditLog(
      {
        userId: actorId,
        action: "STOCK_CHANGED",
        entityType: "Product",
        entityId: product.id,
        metadata: {
          name: product.name,
          sku: product.sku,
          mode: input.mode,
          quantity: input.quantity,
          from: product.stock,
          to: updated,
          reason: input.reason || null,
        },
      },
      tx,
    );

    return { stock: updated };
  }, TRANSACTION_OPTIONS);
}

export type StockHistoryItem = {
  id: string;
  createdAt: Date;
  productName: string;
  sku: string;
  mode: string;
  from: number;
  to: number;
  reason: string | null;
  actorName: string | null;
};

/**
 * Үлдэгдлийн өөрчлөлтийн түүх (AuditLog дээр суурилна).
 * Захиалгаас болж хасагдсан үлдэгдэл ч энд харагдана.
 */
export async function listStockHistory(
  shopId: string,
  limit = 20,
): Promise<StockHistoryItem[]> {
  const productIds = await prisma.product.findMany({
    where: { shopId },
    select: { id: true },
  });

  if (productIds.length === 0) return [];

  const logs = await prisma.auditLog.findMany({
    where: {
      action: "STOCK_CHANGED",
      entityType: "Product",
      entityId: { in: productIds.map((p) => p.id) },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      createdAt: true,
      metadata: true,
      user: { select: { name: true } },
    },
  });

  return logs.map((log) => {
    const meta = (log.metadata ?? {}) as Record<string, unknown>;

    return {
      id: log.id,
      createdAt: log.createdAt,
      productName: typeof meta.name === "string" ? meta.name : "—",
      sku: typeof meta.sku === "string" ? meta.sku : "—",
      mode: typeof meta.mode === "string" ? meta.mode : "SET",
      from: typeof meta.from === "number" ? meta.from : 0,
      to: typeof meta.to === "number" ? meta.to : 0,
      reason: typeof meta.reason === "string" ? meta.reason : null,
      actorName: log.user?.name ?? null,
    };
  });
}
