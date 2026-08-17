import type { Prisma } from "@/generated/prisma/client";
import type { PaymentMethod, PaymentStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma/client";
import { TRANSACTION_OPTIONS } from "@/lib/prisma/transaction";
import { writeAuditLog } from "@/lib/services/audit";
import { notifyAdmins, notifyShop } from "@/lib/services/notification";
import { assertTransition } from "@/lib/services/order-status";
import {
  buildPaginated,
  DEFAULT_PAGE_SIZE,
  type Paginated,
} from "@/lib/services/pagination";
import { formatCurrency, formatOrderNumber } from "@/lib/utils/format";

type ConfirmPaymentInput = {
  /**
   * Төлбөрийн төрөл — захиалга үүсэх үед мэдэгддэггүй тул ЭНД тодорхойлогдоно.
   * Жолооч хэрэглэгчээс юугаар төлөхийг нь асууж сонгоно.
   */
  method: PaymentMethod;
  receivedAmount?: number;
  reference?: string;
  note?: string;
};

/**
 * Төлбөр баталгаажуулах → захиалгыг дуусгах.
 *
 * Нэг transaction дотор:
 *   DELIVERED → PAYMENT_CONFIRMED → COMPLETED
 *   Order.paymentMethod / Payment.method = сонгосон төрөл
 *   Payment.status = PAID (хэн, хэзээ баталгаажуулсныг бүртгэнэ)
 *   Delivery.status = COMPLETED, completedAt
 *   Жолоочийн төлөв сэргэнэ (өөр ажил байхгүй бол AVAILABLE)
 *
 * `driverId` өгвөл зөвхөн ӨӨРИЙН хүргэлтийг баталгаажуулна.
 * Админ дуудахад `driverId = null`.
 */
export async function confirmPayment(params: {
  orderId: string;
  input: ConfirmPaymentInput;
  actorId: string;
  driverId: string | null;
}): Promise<void> {
  const { orderId, input, actorId, driverId } = params;

  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        ...(driverId ? { delivery: { driverId } } : {}),
      },
      select: {
        id: true,
        orderNumber: true,
        shopId: true,
        status: true,
        totalAmount: true,
        paymentMethod: true,
        paymentStatus: true,
        delivery: { select: { id: true, driverId: true, driverEarning: true } },
        payment: { select: { id: true } },
      },
    });

    if (!order) {
      throw new Error("Та энэ захиалгад хандах эрхгүй байна.");
    }

    if (!order.delivery || !order.payment) {
      throw new Error("Хүргэлт эсвэл төлбөрийн бичлэг олдсонгүй.");
    }

    // Урьдчилж төлсөн бол мөнгө дахин авахгүй, зөвхөн дуусгана
    const isPrepaid =
      input.method === "PREPAID" || order.paymentStatus === "PAID";

    const receivedAmount = isPrepaid
      ? order.totalAmount
      : (input.receivedAmount ?? order.totalAmount);

    // Бэлэн мөнгөний үед авсан дүн захиалгын дүнтэй ЯГ таарах ёстой
    if (!isPrepaid && receivedAmount !== order.totalAmount) {
      throw new Error(
        `Төлбөрийн дүн буруу байна. Авах ёстой: ${formatCurrency(order.totalAmount)}`,
      );
    }

    // DELIVERED → PAYMENT_CONFIRMED → COMPLETED
    assertTransition(order.status, "PAYMENT_CONFIRMED");
    assertTransition("PAYMENT_CONFIRMED", "COMPLETED");

    const now = new Date();

    await tx.payment.update({
      where: { id: order.payment.id },
      data: {
        method: input.method,
        status: "PAID",
        receivedAmount,
        reference: input.reference || null,
        note: input.note || null,
        confirmedById: actorId,
        confirmedAt: now,
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentMethod: input.method,
        paymentStatus: "PAID",
        status: "COMPLETED",
      },
    });

    await tx.delivery.update({
      where: { id: order.delivery.id },
      data: { status: "COMPLETED", completedAt: now },
    });

    // Жолоочид өөр идэвхтэй ажил байхгүй бол сул болгоно
    const activeCount = await tx.delivery.count({
      where: {
        driverId: order.delivery.driverId,
        status: {
          in: ["ASSIGNED", "ACCEPTED", "PICKED_UP", "ON_THE_WAY", "DELIVERED"],
        },
      },
    });

    const driver = await tx.driver.findUnique({
      where: { id: order.delivery.driverId },
      select: { status: true },
    });

    if (driver && driver.status !== "OFFLINE" && driver.status !== "INACTIVE") {
      await tx.driver.update({
        where: { id: order.delivery.driverId },
        data: { status: activeCount > 0 ? "BUSY" : "AVAILABLE" },
      });
    }

    await writeAuditLog(
      {
        userId: actorId,
        action: "PAYMENT_CONFIRMED",
        entityType: "Order",
        entityId: order.id,
        metadata: {
          orderNumber: order.orderNumber,
          method: input.method,
          amount: order.totalAmount,
          receivedAmount,
          reference: input.reference || null,
        },
      },
      tx,
    );

    await writeAuditLog(
      {
        userId: actorId,
        action: "ORDER_COMPLETED",
        entityType: "Order",
        entityId: order.id,
        metadata: {
          orderNumber: order.orderNumber,
          driverEarning: order.delivery.driverEarning,
        },
      },
      tx,
    );

    await notifyShop(
      order.shopId,
      {
        type: "PAYMENT_CONFIRMED",
        title: "Төлбөр баталгаажлаа",
        message: `${formatOrderNumber(order.orderNumber)} — ${formatCurrency(receivedAmount)} төлөгдөж, захиалга дууслаа.`,
        entityType: "Order",
        entityId: order.id,
      },
      tx,
    );

    await notifyAdmins(
      {
        type: "PAYMENT_CONFIRMED",
        title: "Төлбөр баталгаажлаа",
        message: `${formatOrderNumber(order.orderNumber)} — ${formatCurrency(receivedAmount)}`,
        entityType: "Order",
        entityId: order.id,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

// ─────────────────────────────────────────────────────────────
// ЖАГСААЛТ / ТАЙЛАН
// ─────────────────────────────────────────────────────────────

export type PaymentListItem = {
  id: string;
  orderId: string;
  orderNumber: number;
  /** Жолооч баталгаажуулах хүртэл мэдэгдэхгүй */
  method: PaymentMethod | null;
  status: PaymentStatus;
  amount: number;
  receivedAmount: number | null;
  reference: string | null;
  confirmedAt: Date | null;
  confirmedByName: string | null;
  createdAt: Date;
  shopName: string;
  customerName: string;
  driverName: string | null;
};

export async function listPayments({
  query = "",
  method = "ALL",
  status = "ALL",
  shopId,
  from,
  to,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: {
  query?: string;
  method?: PaymentMethod | "ALL";
  status?: PaymentStatus | "ALL";
  /** Тодорхой дэлгүүрийн төлбөр */
  shopId?: string;
  /** Үүссэн огнооны хязгаар */
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<PaymentListItem>> {
  const numericQuery = Number.parseInt(query.replace(/^#/, ""), 10);
  const hasNumericQuery = Number.isFinite(numericQuery);

  const where: Prisma.PaymentWhereInput = {
    ...(method !== "ALL" ? { method } : {}),
    ...(status !== "ALL" ? { status } : {}),
    ...(shopId ? { order: { shopId } } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        }
      : {}),
    ...(query
      ? {
          OR: [
            ...(hasNumericQuery
              ? [{ order: { orderNumber: numericQuery } }]
              : []),
            {
              order: {
                customer: {
                  name: { contains: query, mode: "insensitive" as const },
                },
              },
            },
            {
              order: {
                shop: {
                  name: { contains: query, mode: "insensitive" as const },
                },
              },
            },
            { reference: { contains: query, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [total, payments] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        orderId: true,
        method: true,
        status: true,
        amount: true,
        receivedAmount: true,
        reference: true,
        confirmedAt: true,
        createdAt: true,
        confirmedBy: { select: { name: true } },
        order: {
          select: {
            orderNumber: true,
            shop: { select: { name: true } },
            customer: { select: { name: true } },
            delivery: { select: { driver: { select: { name: true } } } },
          },
        },
      },
    }),
  ]);

  const items: PaymentListItem[] = payments.map((payment) => ({
    id: payment.id,
    orderId: payment.orderId,
    orderNumber: payment.order.orderNumber,
    method: payment.method,
    status: payment.status,
    amount: payment.amount,
    receivedAmount: payment.receivedAmount,
    reference: payment.reference,
    confirmedAt: payment.confirmedAt,
    confirmedByName: payment.confirmedBy?.name ?? null,
    createdAt: payment.createdAt,
    shopName: payment.order.shop.name,
    customerName: payment.order.customer.name,
    driverName: payment.order.delivery?.driver.name ?? null,
  }));

  return buildPaginated(items, total, page, pageSize);
}

export type PaymentTotals = {
  byMethod: Record<PaymentMethod, { count: number; amount: number }>;
  paidTotal: number;
  pendingTotal: number;
};

/** Төлбөрийн төрлөөр ангилсан нийлбэр (зөвхөн төлөгдсөн). */
export async function getPaymentTotals(from?: Date): Promise<PaymentTotals> {
  const dateFilter = from ? { confirmedAt: { gte: from } } : {};

  const [paidGroups, pending] = await Promise.all([
    prisma.payment.groupBy({
      by: ["method"],
      where: { status: "PAID", ...dateFilter },
      _count: { _all: true },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: { status: "PENDING" },
      _sum: { amount: true },
    }),
  ]);

  const byMethod: Record<PaymentMethod, { count: number; amount: number }> = {
    CASH: { count: 0, amount: 0 },
    QPAY: { count: 0, amount: 0 },
    BANK_TRANSFER: { count: 0, amount: 0 },
    PREPAID: { count: 0, amount: 0 },
  };

  let paidTotal = 0;

  for (const group of paidGroups) {
    const amount = group._sum.amount ?? 0;
    paidTotal += amount;

    // Төлбөрийн төрөл нь зөвхөн баталгаажсаны дараа тодорхой болдог тул
    // онолын хувьд null байж болно — тэрийг задаргаанд оруулахгүй
    if (group.method) {
      byMethod[group.method] = { count: group._count._all, amount };
    }
  }

  return {
    byMethod,
    paidTotal,
    pendingTotal: pending._sum.amount ?? 0,
  };
}

export type RevenueReport = {
  completedOrders: number;
  grossSales: number;
  deliveryRevenue: number;
  companyRevenue: number;
  driverPayout: number;
  perDriver: {
    driverId: string;
    driverName: string;
    deliveries: number;
    earning: number;
  }[];
  perShop: {
    shopName: string;
    orders: number;
    sales: number;
    deliveryFees: number;
  }[];
};

/**
 * Орлогын тайлан — зөвхөн ДУУССАН захиалгуудаар.
 *
 * Бүх нийлбэрийг DB талд `groupBy`/`aggregate`-аар бодуулна.
 */
export async function getRevenueReport(from?: Date): Promise<RevenueReport> {
  const orderWhere: Prisma.OrderWhereInput = {
    status: "COMPLETED",
    ...(from ? { createdAt: { gte: from } } : {}),
  };
  const deliveryWhere: Prisma.DeliveryWhereInput = {
    status: "COMPLETED",
    ...(from ? { completedAt: { gte: from } } : {}),
  };

  const [
    orderTotals,
    deliveryTotals,
    driverGroups,
    shopGroups,
    drivers,
    shops,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: orderWhere,
      _count: { _all: true },
      _sum: { subtotal: true, deliveryFee: true },
    }),
    prisma.delivery.aggregate({
      where: deliveryWhere,
      _sum: { driverEarning: true, companyEarning: true },
    }),
    prisma.delivery.groupBy({
      by: ["driverId"],
      where: deliveryWhere,
      _count: { _all: true },
      _sum: { driverEarning: true },
    }),
    prisma.order.groupBy({
      by: ["shopId"],
      where: orderWhere,
      _count: { _all: true },
      _sum: { subtotal: true, deliveryFee: true },
    }),
    prisma.driver.findMany({ select: { id: true, name: true } }),
    prisma.shop.findMany({ select: { id: true, name: true } }),
  ]);

  const driverNames = new Map(
    drivers.map((driver) => [driver.id, driver.name]),
  );
  const shopNames = new Map(shops.map((shop) => [shop.id, shop.name]));

  return {
    completedOrders: orderTotals._count._all,
    grossSales: orderTotals._sum.subtotal ?? 0,
    deliveryRevenue: orderTotals._sum.deliveryFee ?? 0,
    companyRevenue: deliveryTotals._sum.companyEarning ?? 0,
    driverPayout: deliveryTotals._sum.driverEarning ?? 0,
    perDriver: driverGroups
      .map((group) => ({
        driverId: group.driverId,
        driverName: driverNames.get(group.driverId) ?? "—",
        deliveries: group._count._all,
        earning: group._sum.driverEarning ?? 0,
      }))
      .sort((a, b) => b.earning - a.earning),
    perShop: shopGroups
      .map((group) => ({
        shopName: shopNames.get(group.shopId) ?? "—",
        orders: group._count._all,
        sales: group._sum.subtotal ?? 0,
        deliveryFees: group._sum.deliveryFee ?? 0,
      }))
      .sort((a, b) => b.sales - a.sales),
  };
}
