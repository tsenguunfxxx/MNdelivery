import type { Prisma } from "@/generated/prisma/client";
import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/generated/prisma/enums";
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
import { resolveDeliveryFee } from "@/lib/services/pricing";
import { formatCurrency, formatOrderNumber } from "@/lib/utils/format";
import type { OrderCreateInput } from "@/lib/validations/order";

// ─────────────────────────────────────────────────────────────
// ЗАХИАЛГА ҮҮСГЭХ
// ─────────────────────────────────────────────────────────────

export type CreateOrderResult = {
  id: string;
  orderNumber: number;
  totalAmount: number;
};

/**
 * Захиалга үүсгэх — системийн хамгийн чухал үйлдэл.
 *
 * Нэг transaction дотор:
 *   1. Бараа бүрийн үлдэгдлийг НӨХЦӨЛТ хасалтаар шалгаж хасна
 *   2. Хэрэглэгчийг утсаар нь upsert хийнэ
 *   3. Хаяг үүсгэнэ
 *   4. Захиалга + мөрүүдийг үүсгэнэ (үнэ snapshot)
 *   5. Төлбөрийн бичлэг үүсгэнэ
 *   6. Audit + мэдэгдэл
 *
 * Аль нэг алхам бүтэлгүйтвэл БҮГД буцна — хагас захиалга үүсэхгүй.
 *
 * ЖИЧ: Үнийг client-ээс АВАХГҮЙ, зөвхөн DB-ээс уншсан утгыг ашиглана.
 * ЖИЧ: Төлбөрийн төрөл ЭНД тодорхойлогдохгүй — жолооч хүргэлтийн үед
 *      хэрэглэгчээс асууж сонгоно (`confirmPayment`).
 */
export async function createOrder(
  input: OrderCreateInput,
  shopId: string,
  actorId: string,
): Promise<CreateOrderResult> {
  // Ижил барааг олон мөрөөр сонгосон бол нэгтгэнэ
  const quantityByProduct = new Map<string, number>();
  for (const item of input.items) {
    quantityByProduct.set(
      item.productId,
      (quantityByProduct.get(item.productId) ?? 0) + item.quantity,
    );
  }

  const productIds = [...quantityByProduct.keys()];

  // Зөвхөн ӨӨРИЙН дэлгүүрийн, идэвхтэй бараа
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, shopId, status: "ACTIVE" },
    select: { id: true, name: true, price: true, stock: true },
  });

  if (products.length !== productIds.length) {
    throw new Error("Сонгосон бараа олдсонгүй эсвэл идэвхгүй байна.");
  }

  const lines = products.map((product) => {
    const quantity = quantityByProduct.get(product.id) ?? 0;
    return {
      product,
      quantity,
      subtotal: product.price * quantity,
    };
  });

  const subtotal = lines.reduce((sum, line) => sum + line.subtotal, 0);

  // Хүргэлтийн үнэ — DeliveryPricing дүрмээс (hardcode биш)
  const fee = await resolveDeliveryFee({
    shopId,
    district: input.district,
  });

  const totalAmount = subtotal + fee.baseFee;

  return prisma.$transaction(async (tx) => {
    // 1. Үлдэгдэл хасах — нөхцөлт update тул хоёр захиалга зэрэг ирсэн ч
    //    үлдэгдэл сөрөг рүү орохгүй
    for (const line of lines) {
      const result = await tx.product.updateMany({
        where: {
          id: line.product.id,
          shopId,
          stock: { gte: line.quantity },
        },
        data: { stock: { decrement: line.quantity } },
      });

      if (result.count === 0) {
        throw new Error(
          `"${line.product.name}" барааны үлдэгдэл хүрэлцэхгүй байна.`,
        );
      }
    }

    // 2. Хэрэглэгч (нэг дэлгүүрт нэг утас = нэг хэрэглэгч)
    const customer = await tx.customer.upsert({
      where: { shopId_phone: { shopId, phone: input.customerPhone } },
      update: { name: input.customerName },
      create: {
        shopId,
        name: input.customerName,
        phone: input.customerPhone,
      },
      select: { id: true },
    });

    // 3. Хаяг
    const address = await tx.address.create({
      data: {
        customerId: customer.id,
        district: input.district,
        khoroo: input.khoroo,
        building: input.building,
        apartment: input.apartment,
        additionalInfo: input.additionalInfo || null,
      },
      select: { id: true },
    });

    // 4. Захиалга + мөрүүд (нэр, үнэ snapshot)
    const order = await tx.order.create({
      data: {
        shopId,
        customerId: customer.id,
        addressId: address.id,
        subtotal,
        deliveryFee: fee.baseFee,
        totalAmount,
        paymentStatus: "PENDING",
        status: "PENDING",
        note: input.note || null,
        items: {
          create: lines.map((line) => ({
            productId: line.product.id,
            productName: line.product.name,
            quantity: line.quantity,
            unitPrice: line.product.price,
            subtotal: line.subtotal,
          })),
        },
      },
      select: { id: true, orderNumber: true, totalAmount: true },
    });

    // 5. Төлбөр — төрөл нь хараахан тодорхойгүй (жолооч сонгоно)
    await tx.payment.create({
      data: {
        orderId: order.id,
        status: "PENDING",
        amount: totalAmount,
      },
    });

    // 6. Audit + мэдэгдэл
    await writeAuditLog(
      {
        userId: actorId,
        action: "ORDER_CREATED",
        entityType: "Order",
        entityId: order.id,
        metadata: {
          orderNumber: order.orderNumber,
          subtotal,
          deliveryFee: fee.baseFee,
          totalAmount,
          pricingRule: fee.pricingName,
          itemCount: lines.length,
        },
      },
      tx,
    );

    await notifyAdmins(
      {
        type: "ORDER_CREATED",
        title: "Шинэ захиалга",
        message: `${formatOrderNumber(order.orderNumber)} — ${formatCurrency(totalAmount)}`,
        entityType: "Order",
        entityId: order.id,
      },
      tx,
    );

    return order;
  }, TRANSACTION_OPTIONS);
}

// ─────────────────────────────────────────────────────────────
// ЗАХИАЛГА ЦУЦЛАХ
// ─────────────────────────────────────────────────────────────

/**
 * Захиалга цуцлах — үлдэгдлийг БУЦААНА.
 *
 * `shopId` өгвөл зөвхөн тухайн дэлгүүрийн захиалгыг цуцална (SHOP хэрэглэгч).
 * `null` бол админ.
 */
export async function cancelOrder(
  orderId: string,
  reason: string,
  shopId: string | null,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, ...(shopId ? { shopId } : {}) },
      select: {
        id: true,
        orderNumber: true,
        shopId: true,
        status: true,
        paymentStatus: true,
        items: { select: { productId: true, quantity: true } },
      },
    });

    if (!order) {
      throw new Error("Та энэ захиалгад хандах эрхгүй байна.");
    }

    assertTransition(order.status, "CANCELLED");

    // Үлдэгдлийг буцаана
    for (const item of order.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }

    const nextPaymentStatus =
      order.paymentStatus === "PAID" ? "REFUNDED" : order.paymentStatus;

    await tx.order.update({
      where: { id: order.id },
      data: {
        status: "CANCELLED",
        cancelReason: reason,
        paymentStatus: nextPaymentStatus,
      },
    });

    // Payment бичлэгийг мөн ижилтгэнэ — эс бөгөөс цуцлагдсан захиалгын
    // төлбөр орлогын тайланд PAID хэвээр тоологдоно
    await tx.payment.updateMany({
      where: { orderId: order.id },
      data: { status: nextPaymentStatus },
    });

    // Хүргэлт оноогдсон байсан бол түүнийг ч цуцална
    await tx.delivery.updateMany({
      where: { orderId: order.id },
      data: { status: "CANCELLED" },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "ORDER_CANCELLED",
        entityType: "Order",
        entityId: order.id,
        metadata: { orderNumber: order.orderNumber, reason },
      },
      tx,
    );

    await notifyShop(
      order.shopId,
      {
        type: "ORDER_CANCELLED",
        title: "Захиалга цуцлагдлаа",
        message: `${formatOrderNumber(order.orderNumber)} — ${reason}`,
        entityType: "Order",
        entityId: order.id,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

// ─────────────────────────────────────────────────────────────
// ЖАГСААЛТ / ДЭЛГЭРЭНГҮЙ
// ─────────────────────────────────────────────────────────────

export type OrderListItem = {
  id: string;
  orderNumber: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  /** Жолооч төлбөр авах хүртэл `null` */
  paymentMethod: PaymentMethod | null;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  createdAt: Date;
  customerName: string;
  customerPhone: string;
  shopName: string;
  district: string;
  itemCount: number;
  driverName: string | null;
};

type ListOrdersParams = {
  /** SHOP хэрэглэгчид заавал өгнө. Админд `null`. */
  shopId: string | null;
  query?: string;
  status?: OrderStatus | "ALL";
  /** Нэмэлт шүүлтүүрүүд (§31) */
  filters?: OrderFilters;
  page?: number;
  pageSize?: number;
};

export type OrderFilters = {
  /** Зөвхөн ADMIN — тодорхой нэг дэлгүүрээр шүүх */
  filterShopId?: string;
  driverId?: string;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  district?: string;
  from?: Date;
  to?: Date;
};

/** Нэмэлт шүүлтүүрийг Prisma нөхцөл болгоно (жагсаалт + тоолуур хоёрт нийтлэг). */
function buildFilterWhere(filters: OrderFilters = {}): Prisma.OrderWhereInput {
  const {
    filterShopId,
    driverId,
    paymentStatus,
    paymentMethod,
    district,
    from,
    to,
  } = filters;

  return {
    ...(filterShopId ? { shopId: filterShopId } : {}),
    ...(driverId ? { delivery: { driverId } } : {}),
    ...(paymentStatus ? { paymentStatus } : {}),
    ...(paymentMethod ? { paymentMethod } : {}),
    ...(district ? { address: { district } } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        }
      : {}),
  };
}

export async function listOrders({
  shopId,
  query = "",
  status = "ALL",
  filters,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: ListOrdersParams): Promise<Paginated<OrderListItem>> {
  // Захиалгын дугаараар хайх боломж (#10245 эсвэл 10245)
  const numericQuery = Number.parseInt(query.replace(/^#/, ""), 10);
  const hasNumericQuery = Number.isFinite(numericQuery);

  const where: Prisma.OrderWhereInput = {
    // ЖИЧ: session-ээс ирсэн shopId нь ХАМГИЙН ЧУХАЛ хязгаарлалт тул
    // нэмэлт шүүлтүүрийн ДАРАА бичигдэж, түүнийг дарж бичнэ
    ...buildFilterWhere(filters),
    ...(shopId ? { shopId } : {}),
    ...(status !== "ALL" ? { status } : {}),
    ...(query
      ? {
          OR: [
            ...(hasNumericQuery ? [{ orderNumber: numericQuery }] : []),
            {
              customer: {
                name: { contains: query, mode: "insensitive" as const },
              },
            },
            { customer: { phone: { contains: query } } },
            ...(shopId
              ? []
              : [
                  {
                    shop: {
                      name: { contains: query, mode: "insensitive" as const },
                    },
                  },
                ]),
          ],
        }
      : {}),
  };

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
        subtotal: true,
        deliveryFee: true,
        totalAmount: true,
        createdAt: true,
        customer: { select: { name: true, phone: true } },
        shop: { select: { name: true } },
        address: { select: { district: true } },
        _count: { select: { items: true } },
        delivery: { select: { driver: { select: { name: true } } } },
      },
    }),
  ]);

  const items: OrderListItem[] = orders.map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    totalAmount: order.totalAmount,
    createdAt: order.createdAt,
    customerName: order.customer.name,
    customerPhone: order.customer.phone,
    shopName: order.shop.name,
    district: order.address.district,
    itemCount: order._count.items,
    driverName: order.delivery?.driver.name ?? null,
  }));

  return buildPaginated(items, total, page, pageSize);
}

/**
 * Төлвөөр ангилсан захиалгын тоо (табны дэргэд харагдана).
 * Нэмэлт шүүлтүүр өгвөл тоо нь мөн адил шүүгдэнэ — эс бөгөөс табны тоо
 * жагсаалттай зөрөх болно.
 */
export async function countOrdersByStatus(
  shopId: string | null,
  filters?: OrderFilters,
): Promise<Record<OrderStatus | "ALL", number>> {
  const groups = await prisma.order.groupBy({
    by: ["status"],
    where: { ...buildFilterWhere(filters), ...(shopId ? { shopId } : {}) },
    _count: { _all: true },
  });

  const counts = {
    ALL: 0,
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
  } satisfies Record<OrderStatus | "ALL", number>;

  for (const group of groups) {
    counts[group.status] = group._count._all;
    counts.ALL += group._count._all;
  }

  return counts;
}

/**
 * Захиалгын дэлгэрэнгүй.
 * `shopId` өгвөл өөр дэлгүүрийн захиалга буцаахгүй (`null` буцна → 404).
 */
export async function getOrderDetail(orderId: string, shopId: string | null) {
  return prisma.order.findFirst({
    where: { id: orderId, ...(shopId ? { shopId } : {}) },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      subtotal: true,
      deliveryFee: true,
      totalAmount: true,
      note: true,
      cancelReason: true,
      createdAt: true,
      shop: { select: { id: true, name: true, phone: true } },
      customer: { select: { name: true, phone: true } },
      address: {
        select: {
          district: true,
          khoroo: true,
          building: true,
          apartment: true,
          additionalInfo: true,
        },
      },
      items: {
        select: {
          id: true,
          productName: true,
          quantity: true,
          unitPrice: true,
          subtotal: true,
          pickedUp: true,
          // Зураг нь snapshot БИШ — барааны одоогийн зургийг харуулна
          product: { select: { imageUrl: true } },
        },
      },
      payment: {
        select: {
          method: true,
          status: true,
          amount: true,
          receivedAmount: true,
          confirmedAt: true,
        },
      },
      delivery: {
        select: {
          id: true,
          status: true,
          driverEarning: true,
          companyEarning: true,
          assignedAt: true,
          acceptedAt: true,
          pickedUpAt: true,
          deliveredAt: true,
          completedAt: true,
          proofImageUrl: true,
          driver: { select: { id: true, name: true, phone: true } },
        },
      },
    },
  });
}

export type OrderDetail = NonNullable<
  Awaited<ReturnType<typeof getOrderDetail>>
>;
