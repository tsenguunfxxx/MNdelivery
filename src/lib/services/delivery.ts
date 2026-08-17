import type { Prisma } from "@/generated/prisma/client";
import type { DeliveryStatus, OrderStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma/client";
import { TRANSACTION_OPTIONS } from "@/lib/prisma/transaction";
import { writeAuditLog } from "@/lib/services/audit";
import {
  notifyAdmins,
  notifyDriver,
  notifyShop,
} from "@/lib/services/notification";
import {
  ACTIVE_DELIVERY_STATUSES,
  assertTransition,
  FINISHED_DELIVERY_STATUSES,
} from "@/lib/services/order-status";
import { resolveDeliveryFee } from "@/lib/services/pricing";
import { formatCurrency, formatOrderNumber } from "@/lib/utils/format";

/**
 * Захиалга + хүргэлтийн төлвийг ХАМТАД нь шинэчилнэ.
 *
 * Order.status нь эх сурвалж — Delivery.status түүнийг дагана.
 * Хоёрыг үргэлж нэг transaction дотор зэрэг өөрчилснөөр зөрөх боломжгүй.
 */
async function moveStatus(
  tx: Prisma.TransactionClient,
  params: {
    orderId: string;
    deliveryId: string;
    from: OrderStatus;
    to: OrderStatus;
    deliveryStatus: DeliveryStatus;
    deliveryData?: Prisma.DeliveryUpdateInput;
  },
): Promise<void> {
  assertTransition(params.from, params.to);

  await tx.order.update({
    where: { id: params.orderId },
    data: { status: params.to },
  });

  await tx.delivery.update({
    where: { id: params.deliveryId },
    data: { status: params.deliveryStatus, ...params.deliveryData },
  });
}

/** Жолоочийн төлвийг идэвхтэй хүргэлтийн тоогоор нь шинэчилнэ. */
async function syncDriverAvailability(
  tx: Prisma.TransactionClient,
  driverId: string,
): Promise<void> {
  const driver = await tx.driver.findUnique({
    where: { id: driverId },
    select: { status: true },
  });

  // Гараар OFFLINE / INACTIVE болгосон жолоочийг автоматаар асаахгүй
  if (!driver || driver.status === "OFFLINE" || driver.status === "INACTIVE") {
    return;
  }

  const activeCount = await tx.delivery.count({
    where: { driverId, status: { in: ACTIVE_DELIVERY_STATUSES } },
  });

  await tx.driver.update({
    where: { id: driverId },
    data: { status: activeCount > 0 ? "BUSY" : "AVAILABLE" },
  });
}

// ─────────────────────────────────────────────────────────────
// ADMIN — ОНООХ
// ─────────────────────────────────────────────────────────────

/**
 * Захиалгыг жолоочид оноох.
 *
 * PENDING бол шинээр Delivery үүсгэнэ, ASSIGNED бол (жолооч хараахан хүлээж
 * аваагүй байхад) өөр жолооч руу шилжүүлнэ.
 *
 * Жолоочийн болон компанийн орлогыг ОНООХ ҮЕД хөлдөөнө — дараа тариф
 * өөрчлөгдсөн ч энэ захиалгын тооцоо хэвээр үлдэнэ.
 */
export async function assignDriver(
  orderId: string,
  driverId: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        orderNumber: true,
        shopId: true,
        status: true,
        deliveryFee: true,
        totalAmount: true,
        address: { select: { district: true } },
        delivery: { select: { id: true, driverId: true, status: true } },
      },
    });

    if (!order) throw new Error("Захиалга олдсонгүй.");

    const driver = await tx.driver.findUnique({
      where: { id: driverId },
      select: { id: true, name: true, status: true },
    });

    if (!driver) throw new Error("Жолооч олдсонгүй.");
    if (driver.status === "INACTIVE") {
      throw new Error("Идэвхгүй жолоочид захиалга оноох боломжгүй.");
    }

    // Тухайн үеийн тарифаас жолоочийн хувийг авна
    const fee = await resolveDeliveryFee({
      shopId: order.shopId,
      district: order.address.district,
    });
    const driverEarning = Math.min(fee.driverFee, order.deliveryFee);
    const companyEarning = order.deliveryFee - driverEarning;

    if (order.delivery) {
      // Дахин оноох — зөвхөн жолооч хүлээж авахаас өмнө
      if (order.delivery.status !== "ASSIGNED") {
        throw new Error(
          "Жолооч захиалгыг хүлээн авсан тул өөр жолооч оноох боломжгүй.",
        );
      }

      const previousDriverId = order.delivery.driverId;

      await tx.delivery.update({
        where: { id: order.delivery.id },
        data: {
          driverId,
          driverEarning,
          companyEarning,
          assignedAt: new Date(),
        },
      });

      if (previousDriverId !== driverId) {
        await syncDriverAvailability(tx, previousDriverId);
      }
    } else {
      assertTransition(order.status, "ASSIGNED");

      await tx.delivery.create({
        data: {
          orderId: order.id,
          driverId,
          status: "ASSIGNED",
          deliveryFee: order.deliveryFee,
          driverEarning,
          companyEarning,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { status: "ASSIGNED" },
      });
    }

    await syncDriverAvailability(tx, driverId);

    await writeAuditLog(
      {
        userId: actorId,
        action: "DRIVER_ASSIGNED",
        entityType: "Order",
        entityId: order.id,
        metadata: {
          orderNumber: order.orderNumber,
          driverId,
          driverName: driver.name,
          driverEarning,
          companyEarning,
        },
      },
      tx,
    );

    await notifyDriver(
      driverId,
      {
        type: "ORDER_ASSIGNED",
        title: "Шинэ хүргэлт",
        message: `${formatOrderNumber(order.orderNumber)} — ${formatCurrency(order.totalAmount)}`,
        entityType: "Order",
        entityId: order.id,
      },
      tx,
    );

    await notifyShop(
      order.shopId,
      {
        type: "ORDER_ASSIGNED",
        title: "Жолооч оноогдлоо",
        message: `${formatOrderNumber(order.orderNumber)} — ${driver.name}`,
        entityType: "Order",
        entityId: order.id,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

// ─────────────────────────────────────────────────────────────
// DRIVER — ҮЙЛДЛҮҮД
// ─────────────────────────────────────────────────────────────

/**
 * Жолоочийн хүргэлтийг ӨӨРИЙНХ нь эсэхийг шалгаж уншина.
 * driverId нь session-оос ирнэ — өөр жолоочийн хүргэлтэд хандах боломжгүй.
 */
async function loadOwnDelivery(
  tx: Prisma.TransactionClient,
  deliveryId: string,
  driverId: string,
) {
  const delivery = await tx.delivery.findFirst({
    where: { id: deliveryId, driverId },
    select: {
      id: true,
      status: true,
      orderId: true,
      order: {
        select: {
          id: true,
          orderNumber: true,
          shopId: true,
          status: true,
          totalAmount: true,
        },
      },
    },
  });

  if (!delivery) {
    throw new Error("Та энэ хүргэлтэд хандах эрхгүй байна.");
  }

  return delivery;
}

/** 1. Захиалга хүлээн авах: ASSIGNED → ACCEPTED */
export async function acceptDelivery(
  deliveryId: string,
  driverId: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const delivery = await loadOwnDelivery(tx, deliveryId, driverId);

    await moveStatus(tx, {
      orderId: delivery.orderId,
      deliveryId: delivery.id,
      from: delivery.order.status,
      to: "ACCEPTED",
      deliveryStatus: "ACCEPTED",
      deliveryData: { acceptedAt: new Date() },
    });

    await syncDriverAvailability(tx, driverId);

    await writeAuditLog(
      {
        userId: actorId,
        action: "DRIVER_ACCEPTED",
        entityType: "Order",
        entityId: delivery.orderId,
        metadata: { orderNumber: delivery.order.orderNumber },
      },
      tx,
    );

    await notifyShop(
      delivery.order.shopId,
      {
        type: "ORDER_ACCEPTED",
        title: "Жолооч хүлээн авлаа",
        message: `${formatOrderNumber(delivery.order.orderNumber)} захиалгыг жолооч хүлээн авлаа.`,
        entityType: "Order",
        entityId: delivery.orderId,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/** 2. Барааг мөрөөр нь тэмдэглэх (бүгд тэмдэглэгдэх хүртэл төлөв солигдохгүй) */
export async function setItemPickedUp(
  deliveryId: string,
  itemId: string,
  pickedUp: boolean,
  driverId: string,
): Promise<{ allPickedUp: boolean }> {
  return prisma.$transaction(async (tx) => {
    const delivery = await loadOwnDelivery(tx, deliveryId, driverId);

    if (delivery.status !== "ACCEPTED") {
      throw new Error(
        "Барааг тэмдэглэхийн тулд эхлээд захиалгыг хүлээн авна уу.",
      );
    }

    const result = await tx.orderItem.updateMany({
      where: { id: itemId, orderId: delivery.orderId },
      data: { pickedUp },
    });

    if (result.count === 0) {
      throw new Error("Бараа олдсонгүй.");
    }

    const remaining = await tx.orderItem.count({
      where: { orderId: delivery.orderId, pickedUp: false },
    });

    return { allPickedUp: remaining === 0 };
  }, TRANSACTION_OPTIONS);
}

/** 3. Бүх барааг авсныг баталгаажуулах: ACCEPTED → PICKED_UP */
export async function confirmPickup(
  deliveryId: string,
  driverId: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const delivery = await loadOwnDelivery(tx, deliveryId, driverId);

    const remaining = await tx.orderItem.count({
      where: { orderId: delivery.orderId, pickedUp: false },
    });

    if (remaining > 0) {
      throw new Error("Бүх барааг хүлээн авсан гэж тэмдэглэнэ үү.");
    }

    await moveStatus(tx, {
      orderId: delivery.orderId,
      deliveryId: delivery.id,
      from: delivery.order.status,
      to: "PICKED_UP",
      deliveryStatus: "PICKED_UP",
      deliveryData: { pickedUpAt: new Date() },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "ORDER_PICKED_UP",
        entityType: "Order",
        entityId: delivery.orderId,
        metadata: { orderNumber: delivery.order.orderNumber },
      },
      tx,
    );

    await notifyShop(
      delivery.order.shopId,
      {
        type: "ORDER_PICKED_UP",
        title: "Бараа хүлээлгэн өглөө",
        message: `${formatOrderNumber(delivery.order.orderNumber)} — жолооч барааг авлаа.`,
        entityType: "Order",
        entityId: delivery.orderId,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/** 4. Хүргэлт эхлүүлэх: PICKED_UP → ON_THE_WAY */
export async function startDelivery(
  deliveryId: string,
  driverId: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const delivery = await loadOwnDelivery(tx, deliveryId, driverId);

    await moveStatus(tx, {
      orderId: delivery.orderId,
      deliveryId: delivery.id,
      from: delivery.order.status,
      to: "ON_THE_WAY",
      deliveryStatus: "ON_THE_WAY",
      deliveryData: { startedAt: new Date() },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "ORDER_UPDATED",
        entityType: "Order",
        entityId: delivery.orderId,
        metadata: {
          orderNumber: delivery.order.orderNumber,
          status: "ON_THE_WAY",
        },
      },
      tx,
    );

    await notifyShop(
      delivery.order.shopId,
      {
        type: "ORDER_ON_THE_WAY",
        title: "Хүргэлтэнд гарлаа",
        message: `${formatOrderNumber(delivery.order.orderNumber)} — жолооч замд гарлаа.`,
        entityType: "Order",
        entityId: delivery.orderId,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/**
 * 5. Хүргэсэн: ON_THE_WAY → DELIVERED
 *
 * Баталгаажуулалт нь ЗУРАГ — жолооч хүргэсэн барааныхаа зургийг хавсаргана.
 * Гэвч зураг нь ЗААВАЛ биш: интернэт муу, камер ажиллахгүй байх зэрэг
 * шалтгаанаар жолооч ажлаа дуусгаж чадахгүй байх нь илүү том асуудал.
 * Зураг хавсаргасан эсэхийг audit-д тэмдэглэж, админ хянах боломжтой.
 */
export async function markDelivered(
  deliveryId: string,
  driverId: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const delivery = await loadOwnDelivery(tx, deliveryId, driverId);

    const proof = await tx.delivery.findUnique({
      where: { id: delivery.id },
      select: { proofImageUrl: true },
    });

    await moveStatus(tx, {
      orderId: delivery.orderId,
      deliveryId: delivery.id,
      from: delivery.order.status,
      to: "DELIVERED",
      deliveryStatus: "DELIVERED",
      deliveryData: { deliveredAt: new Date() },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "ORDER_DELIVERED",
        entityType: "Order",
        entityId: delivery.orderId,
        metadata: {
          orderNumber: delivery.order.orderNumber,
          hasProofImage: Boolean(proof?.proofImageUrl),
        },
      },
      tx,
    );

    await notifyShop(
      delivery.order.shopId,
      {
        type: "ORDER_DELIVERED",
        title: "Захиалга хүргэгдлээ",
        message: `${formatOrderNumber(delivery.order.orderNumber)} — хүргэгдсэн.`,
        entityType: "Order",
        entityId: delivery.orderId,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/** Хүргэлт амжилтгүй болох: ON_THE_WAY / DELIVERED → FAILED */
export async function markDeliveryFailed(
  deliveryId: string,
  reason: string,
  driverId: string,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const delivery = await loadOwnDelivery(tx, deliveryId, driverId);

    await moveStatus(tx, {
      orderId: delivery.orderId,
      deliveryId: delivery.id,
      from: delivery.order.status,
      to: "FAILED",
      deliveryStatus: "FAILED",
      deliveryData: { failureReason: reason },
    });

    await syncDriverAvailability(tx, driverId);

    await writeAuditLog(
      {
        userId: actorId,
        action: "ORDER_UPDATED",
        entityType: "Order",
        entityId: delivery.orderId,
        metadata: {
          orderNumber: delivery.order.orderNumber,
          status: "FAILED",
          reason,
        },
      },
      tx,
    );

    await notifyAdmins(
      {
        type: "ORDER_FAILED",
        title: "Хүргэлт амжилтгүй",
        message: `${formatOrderNumber(delivery.order.orderNumber)} — ${reason}`,
        entityType: "Order",
        entityId: delivery.orderId,
      },
      tx,
    );

    await notifyShop(
      delivery.order.shopId,
      {
        type: "ORDER_FAILED",
        title: "Хүргэлт амжилтгүй",
        message: `${formatOrderNumber(delivery.order.orderNumber)} — ${reason}`,
        entityType: "Order",
        entityId: delivery.orderId,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

// ─────────────────────────────────────────────────────────────
// УНШИХ
// ─────────────────────────────────────────────────────────────

/** Оноох боломжтой жолоочид — идэвхтэй ачааллынх нь хамт. */
export async function listAssignableDrivers() {
  const drivers = await prisma.driver.findMany({
    where: { status: { not: "INACTIVE" } },
    orderBy: [{ status: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      phone: true,
      status: true,
      vehicleType: true,
      _count: {
        select: {
          deliveries: { where: { status: { in: ACTIVE_DELIVERY_STATUSES } } },
        },
      },
    },
  });

  return drivers.map((driver) => ({
    id: driver.id,
    name: driver.name,
    phone: driver.phone,
    status: driver.status,
    vehicleType: driver.vehicleType,
    activeDeliveries: driver._count.deliveries,
  }));
}

export type AssignableDriver = Awaited<
  ReturnType<typeof listAssignableDrivers>
>[number];

/** Жолоочийн хүргэлтийн дэлгэрэнгүй (өөрийнх эсэхийг шалгана). */
export async function getDriverDelivery(deliveryId: string, driverId: string) {
  return prisma.delivery.findFirst({
    where: { id: deliveryId, driverId },
    select: {
      id: true,
      status: true,
      deliveryFee: true,
      driverEarning: true,
      assignedAt: true,
      acceptedAt: true,
      pickedUpAt: true,
      startedAt: true,
      deliveredAt: true,
      completedAt: true,
      failureReason: true,
      proofImageUrl: true,
      order: {
        select: {
          id: true,
          orderNumber: true,
          status: true,
          note: true,
          subtotal: true,
          totalAmount: true,
          paymentMethod: true,
          paymentStatus: true,
          shop: { select: { name: true, phone: true, address: true } },
          customer: { select: { name: true, phone: true } },
          address: {
            select: {
              district: true,
              khoroo: true,
              building: true,
              apartment: true,
              additionalInfo: true,
              latitude: true,
              longitude: true,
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
            },
          },
        },
      },
    },
  });
}

export type DriverDeliveryDetail = NonNullable<
  Awaited<ReturnType<typeof getDriverDelivery>>
>;

/** Жолоочийн хүргэлтийн жагсаалт (идэвхтэй / түүх). */
export async function listDriverDeliveries(
  driverId: string,
  scope: "ACTIVE" | "HISTORY",
) {
  const deliveries = await prisma.delivery.findMany({
    where: {
      driverId,
      status:
        scope === "ACTIVE"
          ? { in: ACTIVE_DELIVERY_STATUSES }
          : { in: FINISHED_DELIVERY_STATUSES },
    },
    orderBy:
      scope === "ACTIVE" ? { assignedAt: "asc" } : { assignedAt: "desc" },
    take: scope === "ACTIVE" ? 50 : 30,
    select: {
      id: true,
      status: true,
      driverEarning: true,
      assignedAt: true,
      completedAt: true,
      order: {
        select: {
          orderNumber: true,
          totalAmount: true,
          paymentMethod: true,
          shop: { select: { name: true } },
          customer: { select: { name: true, phone: true } },
          address: {
            select: {
              district: true,
              khoroo: true,
              building: true,
              apartment: true,
            },
          },
          _count: { select: { items: true } },
        },
      },
    },
  });

  return deliveries;
}

export type DriverDeliveryListItem = Awaited<
  ReturnType<typeof listDriverDeliveries>
>[number];
