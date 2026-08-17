import type { Prisma } from "@/generated/prisma/client";
import type { OrderStatus, PaymentMethod } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma/client";

/**
 * Дэлгүүрийн ӨӨРИЙН дэлгэрэнгүй тайлан.
 *
 * `shopId` нь бүх query-д ЗААВАЛ орно — дуудагч түүнийг session-ээс өгнө.
 * Ингэснээр өөр дэлгүүрийн тоо хэзээ ч холилдохгүй.
 *
 * Бүх нийлбэрийг DB талд `aggregate`/`groupBy`-аар бодуулна — мөр бүрийг
 * JS рүү татаж нэмэхгүй (олон захиалгатай үед л ялгаа гарна).
 */

export type ShopReportRange = {
  from?: Date;
  to?: Date;
};

export type ShopReport = {
  /** Дууссан захиалгын тоо, борлуулалт */
  completedOrders: number;
  grossSales: number;
  /** Дэлгүүрийн төлсөн хүргэлтийн зардал */
  deliveryFees: number;
  /** Дундаж захиалгын дүн */
  averageOrderValue: number;

  /** Бүх төлвөөр ангилсан захиалгын тоо */
  statusCounts: Record<OrderStatus, number>;
  /** Цуцлагдсан захиалгын тоо, алдагдсан дүн */
  cancelledOrders: number;
  cancelledAmount: number;

  /** Төлбөрийн төрлөөр */
  byPaymentMethod: { method: PaymentMethod; count: number; amount: number }[];
  /** Дүүргээр */
  byDistrict: { district: string; orders: number; amount: number }[];
  /** Хамгийн их зарагдсан бараа */
  topProducts: {
    productId: string;
    name: string;
    quantity: number;
    revenue: number;
  }[];
  /** Хамгийн идэвхтэй хэрэглэгчид */
  topCustomers: {
    customerId: string;
    name: string;
    phone: string;
    orders: number;
    amount: number;
  }[];
  /** Өдрөөр (график зурахад) */
  daily: { date: string; orders: number; amount: number }[];
};

const EMPTY_STATUS_COUNTS: Record<OrderStatus, number> = {
  PENDING: 0,
  ASSIGNED: 0,
  ACCEPTED: 0,
  PICKED_UP: 0,
  ON_THE_WAY: 0,
  DELIVERED: 0,
  PAYMENT_CONFIRMED: 0,
  COMPLETED: 0,
  CANCELLED: 0,
  FAILED: 0,
  RETURNED: 0,
};

/** "2026-08-13" түлхүүр — цагийн бүсийн шилжилтгүйгээр өдрөөр бүлэглэнэ. */
function dateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export async function getShopReport(
  shopId: string,
  range: ShopReportRange = {},
): Promise<ShopReport> {
  const { from, to } = range;

  const dateFilter =
    from || to
      ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
      : {};

  /** Тухайн дэлгүүрийн бүх захиалга (төлөв харгалзахгүй) */
  const allWhere: Prisma.OrderWhereInput = { shopId, ...dateFilter };
  /** Зөвхөн дууссан — орлогын тооцоонд ашиглана */
  const doneWhere: Prisma.OrderWhereInput = {
    shopId,
    status: "COMPLETED",
    ...dateFilter,
  };

  const [
    totals,
    statusGroups,
    cancelled,
    paymentGroups,
    itemGroups,
    customerGroups,
    dailyOrders,
    addressRows,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: doneWhere,
      _count: { _all: true },
      _sum: { subtotal: true, deliveryFee: true, totalAmount: true },
      _avg: { totalAmount: true },
    }),
    prisma.order.groupBy({
      by: ["status"],
      where: allWhere,
      _count: { _all: true },
    }),
    prisma.order.aggregate({
      where: { shopId, status: "CANCELLED", ...dateFilter },
      _count: { _all: true },
      _sum: { totalAmount: true },
    }),
    prisma.order.groupBy({
      by: ["paymentMethod"],
      where: doneWhere,
      _count: { _all: true },
      _sum: { totalAmount: true },
    }),
    prisma.orderItem.groupBy({
      by: ["productId"],
      where: { order: doneWhere },
      _sum: { quantity: true, subtotal: true },
      orderBy: { _sum: { subtotal: "desc" } },
      take: 8,
    }),
    prisma.order.groupBy({
      by: ["customerId"],
      where: doneWhere,
      _count: { _all: true },
      _sum: { totalAmount: true },
      orderBy: { _sum: { totalAmount: "desc" } },
      take: 8,
    }),
    // Өдрөөр бүлэглэхэд Prisma-д date_trunc байхгүй тул шаардлагатай
    // хоёр талбарыг л татаж, санах ойд бүлэглэнэ (хөнгөн)
    prisma.order.findMany({
      where: doneWhere,
      select: { createdAt: true, totalAmount: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.order.findMany({
      where: doneWhere,
      select: { totalAmount: true, address: { select: { district: true } } },
    }),
  ]);

  // ── Төлвийн тоо
  const statusCounts = { ...EMPTY_STATUS_COUNTS };
  for (const group of statusGroups) {
    statusCounts[group.status] = group._count._all;
  }

  // ── Барааны нэрийг нэг query-д авна (N+1 үүсгэхгүй)
  const productIds = itemGroups.map((row) => row.productId);
  const products = productIds.length
    ? await prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true },
      })
    : [];
  const productName = new Map(products.map((p) => [p.id, p.name]));

  // ── Хэрэглэгчийн нэрийг мөн адил
  const customerIds = customerGroups.map((row) => row.customerId);
  const customers = customerIds.length
    ? await prisma.customer.findMany({
        where: { id: { in: customerIds } },
        select: { id: true, name: true, phone: true },
      })
    : [];
  const customerInfo = new Map(customers.map((c) => [c.id, c]));

  // ── Өдрөөр
  const dailyMap = new Map<string, { orders: number; amount: number }>();
  for (const order of dailyOrders) {
    const key = dateKey(order.createdAt);
    const current = dailyMap.get(key) ?? { orders: 0, amount: 0 };
    current.orders += 1;
    current.amount += order.totalAmount;
    dailyMap.set(key, current);
  }

  // ── Дүүргээр
  const districtMap = new Map<string, { orders: number; amount: number }>();
  for (const row of addressRows) {
    const key = row.address.district;
    const current = districtMap.get(key) ?? { orders: 0, amount: 0 };
    current.orders += 1;
    current.amount += row.totalAmount;
    districtMap.set(key, current);
  }

  const grossSales = totals._sum.subtotal ?? 0;
  const deliveryFees = totals._sum.deliveryFee ?? 0;

  return {
    completedOrders: totals._count._all,
    grossSales,
    deliveryFees,
    averageOrderValue: Math.round(totals._avg.totalAmount ?? 0),

    statusCounts,
    cancelledOrders: cancelled._count._all,
    cancelledAmount: cancelled._sum.totalAmount ?? 0,

    // Дууссан захиалга бүр төлбөрийн төрөлтэй байдаг (жолооч баталгаажуулахдаа
    // сонгосон). Онолын хувьд null ирвэл задаргаанд оруулахгүй
    byPaymentMethod: paymentGroups
      .filter((group) => group.paymentMethod !== null)
      .map((group) => ({
        method: group.paymentMethod as PaymentMethod,
        count: group._count._all,
        amount: group._sum.totalAmount ?? 0,
      }))
      .sort((a, b) => b.amount - a.amount),

    byDistrict: [...districtMap.entries()]
      .map(([district, value]) => ({ district, ...value }))
      .sort((a, b) => b.amount - a.amount),

    topProducts: itemGroups.map((row) => ({
      productId: row.productId,
      name: productName.get(row.productId) ?? "Устгагдсан бараа",
      quantity: row._sum.quantity ?? 0,
      revenue: row._sum.subtotal ?? 0,
    })),

    topCustomers: customerGroups.map((row) => {
      const info = customerInfo.get(row.customerId);
      return {
        customerId: row.customerId,
        name: info?.name ?? "—",
        phone: info?.phone ?? "",
        orders: row._count._all,
        amount: row._sum.totalAmount ?? 0,
      };
    }),

    daily: [...dailyMap.entries()]
      .map(([date, value]) => ({ date, ...value }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
