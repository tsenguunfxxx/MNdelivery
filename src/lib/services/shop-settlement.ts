import { prisma } from "@/lib/prisma/client";
import { TRANSACTION_OPTIONS } from "@/lib/prisma/transaction";
import { writeAuditLog } from "@/lib/services/audit";
import { notifyShop } from "@/lib/services/notification";
import { formatCurrency } from "@/lib/utils/format";
import { currentPeriod, type Period } from "@/lib/utils/period";

/**
 * ДЭЛГҮҮРИЙН САРЫН БОРЛУУЛАЛТ БА ШИЛЖҮҮЛЭГ
 *
 * Хэрэглэгч бүх мөнгийг (бараа + хүргэлт) жолоочид өгдөг. Хүргэлтийн
 * компани түүнийг хүлээж авч, сар бүр БАРААНЫ дүнг дэлгүүрт шилжүүлнэ:
 *
 *     Дэлгүүрт шилжүүлэх = Σ Order.subtotal (дууссан захиалга)
 *     Компанид үлдэх     = Σ Order.deliveryFee
 *
 * Шилжүүлсний дараа админ "тушаасан" гэж тэмдэглэхэд дүн болон он сар
 * өдөр нь ShopSettlement дээр хадгалагдана.
 */

export type ShopSalesRow = {
  shopId: string;
  shopName: string;
  shopPhone: string;
  orderCount: number;
  /** Барааны үнийн дүн (₮) — дэлгүүрт өгөх мөнгө */
  salesAmount: number;
  /** Хүргэлтийн төлбөр (₮) — компанид үлдэнэ */
  deliveryFees: number;
  /** Хэрэглэгчээс авсан нийт (salesAmount + deliveryFees) */
  totalAmount: number;
  settlement: ShopSettlementRecord | null;
};

export type ShopSettlementRecord = {
  id: string;
  orderCount: number;
  salesAmount: number;
  deliveryFees: number;
  paidAmount: number;
  reference: string | null;
  note: string | null;
  settledAt: Date;
  settledByName: string | null;
};

export type ShopSalesReport = {
  period: Period;
  rows: ShopSalesRow[];
  totals: {
    orderCount: number;
    salesAmount: number;
    deliveryFees: number;
    /** Шилжүүлсэн нийт дүн (тэмдэглэгдсэн тооцоонуудын нийлбэр) */
    paidAmount: number;
    /** Хараахан шилжүүлээгүй дэлгүүрийн тоо */
    unsettledShops: number;
  };
};

/**
 * Тухайн сарын дэлгүүр бүрийн борлуулалт.
 *
 * Зөвхөн ДУУССАН (COMPLETED) захиалга тооцогдоно — цуцлагдсан, дуусаагүй
 * захиалгын мөнгө хараахан гараагүй байгаа.
 */
export async function getShopSalesReport(
  period: Period,
): Promise<ShopSalesReport> {
  const [groups, shops, settlements] = await Promise.all([
    prisma.order.groupBy({
      by: ["shopId"],
      where: {
        status: "COMPLETED",
        createdAt: { gte: period.from, lte: period.to },
      },
      _count: { _all: true },
      _sum: { subtotal: true, deliveryFee: true },
    }),
    prisma.shop.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true },
    }),
    prisma.shopSettlement.findMany({
      where: { periodYear: period.year, periodMonth: period.month },
      select: {
        id: true,
        shopId: true,
        orderCount: true,
        salesAmount: true,
        deliveryFees: true,
        paidAmount: true,
        reference: true,
        note: true,
        settledAt: true,
        settledBy: { select: { name: true } },
      },
    }),
  ]);

  const salesByShop = new Map(groups.map((group) => [group.shopId, group]));
  const settlementByShop = new Map(
    settlements.map((row) => [row.shopId, row]),
  );

  const rows: ShopSalesRow[] = shops
    .map((shop) => {
      const group = salesByShop.get(shop.id);
      const record = settlementByShop.get(shop.id);
      const salesAmount = group?._sum.subtotal ?? 0;
      const deliveryFees = group?._sum.deliveryFee ?? 0;

      return {
        shopId: shop.id,
        shopName: shop.name,
        shopPhone: shop.phone,
        orderCount: group?._count._all ?? 0,
        salesAmount,
        deliveryFees,
        totalAmount: salesAmount + deliveryFees,
        settlement: record
          ? {
              id: record.id,
              orderCount: record.orderCount,
              salesAmount: record.salesAmount,
              deliveryFees: record.deliveryFees,
              paidAmount: record.paidAmount,
              reference: record.reference,
              note: record.note,
              settledAt: record.settledAt,
              settledByName: record.settledBy?.name ?? null,
            }
          : null,
      };
    })
    // Борлуулалтгүй, тооцоогүй дэлгүүрийг хүснэгтэд оруулахгүй
    .filter((row) => row.orderCount > 0 || row.settlement !== null)
    .sort((a, b) => b.salesAmount - a.salesAmount);

  return {
    period,
    rows,
    totals: {
      orderCount: rows.reduce((sum, row) => sum + row.orderCount, 0),
      salesAmount: rows.reduce((sum, row) => sum + row.salesAmount, 0),
      deliveryFees: rows.reduce((sum, row) => sum + row.deliveryFees, 0),
      paidAmount: rows.reduce(
        (sum, row) => sum + (row.settlement?.paidAmount ?? 0),
        0,
      ),
      unsettledShops: rows.filter((row) => row.settlement === null).length,
    },
  };
}

/** Нэг дэлгүүрийн тухайн сарын бодит тоо (тэмдэглэхийн өмнө дахин бодоход). */
async function computeShopSales(shopId: string, period: Period) {
  const totals = await prisma.order.aggregate({
    where: {
      shopId,
      status: "COMPLETED",
      createdAt: { gte: period.from, lte: period.to },
    },
    _count: { _all: true },
    _sum: { subtotal: true, deliveryFee: true },
  });

  return {
    orderCount: totals._count._all,
    salesAmount: totals._sum.subtotal ?? 0,
    deliveryFees: totals._sum.deliveryFee ?? 0,
  };
}

/**
 * Дэлгүүрт мөнгө шилжүүлснийг тэмдэглэх.
 *
 * АЮУЛГҮЙ БАЙДАЛ: борлуулалтын дүнг client-ээс АВАХГҮЙ — сервер дахин бодно.
 */
export async function settleShop(params: {
  shopId: string;
  period: Period;
  paidAmount: number;
  reference?: string;
  note?: string;
  actorId: string;
}): Promise<void> {
  const { shopId, period, paidAmount, reference, note, actorId } = params;

  const now = currentPeriod();

  if (
    period.year > now.year ||
    (period.year === now.year && period.month > now.month)
  ) {
    throw new Error("Ирээдүйн сарын тооцоо хийх боломжгүй.");
  }

  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { id: true, name: true },
  });

  if (!shop) throw new Error("Дэлгүүр олдсонгүй.");

  const sales = await computeShopSales(shopId, period);

  if (sales.orderCount === 0) {
    throw new Error(
      `${period.label}-д дууссан захиалга байхгүй тул шилжүүлэх зүйл алга.`,
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.shopSettlement.upsert({
      where: {
        shopId_periodYear_periodMonth: {
          shopId,
          periodYear: period.year,
          periodMonth: period.month,
        },
      },
      create: {
        shopId,
        periodYear: period.year,
        periodMonth: period.month,
        ...sales,
        paidAmount,
        reference: reference || null,
        note: note || null,
        settledAt: new Date(),
        settledById: actorId,
      },
      update: {
        ...sales,
        paidAmount,
        reference: reference || null,
        note: note || null,
        settledAt: new Date(),
        settledById: actorId,
      },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "SHOP_SETTLED",
        entityType: "Shop",
        entityId: shopId,
        metadata: {
          shopName: shop.name,
          period: period.value,
          orderCount: sales.orderCount,
          salesAmount: sales.salesAmount,
          paidAmount,
          reference: reference || null,
        },
      },
      tx,
    );

    await notifyShop(
      shopId,
      {
        type: "SYSTEM",
        title: "Борлуулалтын шилжүүлэг",
        message: `${period.label} — ${formatCurrency(paidAmount)} шилжүүлэгдлээ.`,
        entityType: "ShopSettlement",
        entityId: shopId,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/** Тэмдэглэгээг буцаах. */
export async function revertShopSettlement(params: {
  shopId: string;
  period: Period;
  actorId: string;
}): Promise<void> {
  const { shopId, period, actorId } = params;

  await prisma.$transaction(async (tx) => {
    const deleted = await tx.shopSettlement.deleteMany({
      where: { shopId, periodYear: period.year, periodMonth: period.month },
    });

    if (deleted.count === 0) {
      throw new Error("Тухайн сарын тооцоо олдсонгүй.");
    }

    await writeAuditLog(
      {
        userId: actorId,
        action: "SHOP_SETTLEMENT_REVERTED",
        entityType: "Shop",
        entityId: shopId,
        metadata: { period: period.value },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

export type ShopSettlementHistoryItem = {
  id: string;
  shopName: string;
  periodYear: number;
  periodMonth: number;
  orderCount: number;
  salesAmount: number;
  paidAmount: number;
  reference: string | null;
  settledAt: Date;
  settledByName: string | null;
};

/**
 * Шилжүүлгийн түүх — он сар өдрөөрөө.
 * `shopId` өгвөл зөвхөн тухайн дэлгүүрийнх (дэлгүүрийн өөрийн тайланд).
 */
export async function listShopSettlements(
  shopId?: string,
  take = 24,
): Promise<ShopSettlementHistoryItem[]> {
  const rows = await prisma.shopSettlement.findMany({
    where: shopId ? { shopId } : {},
    orderBy: { settledAt: "desc" },
    take,
    select: {
      id: true,
      periodYear: true,
      periodMonth: true,
      orderCount: true,
      salesAmount: true,
      paidAmount: true,
      reference: true,
      settledAt: true,
      shop: { select: { name: true } },
      settledBy: { select: { name: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    shopName: row.shop.name,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    orderCount: row.orderCount,
    salesAmount: row.salesAmount,
    paidAmount: row.paidAmount,
    reference: row.reference,
    settledAt: row.settledAt,
    settledByName: row.settledBy?.name ?? null,
  }));
}
