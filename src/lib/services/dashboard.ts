import type { OrderStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma/client";
import { ACTIVE_DELIVERY_STATUSES } from "@/lib/services/order-status";

/** Тухайн өдрийн 00:00 (сервер цагаар) */
export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export type AdminDashboardStats = {
  totalOrders: number;
  todayOrders: number;
  byStatus: Record<OrderStatus, number>;
  activeDeliveries: number;
  totalRevenue: number;
  companyRevenue: number;
  driverPayout: number;
  activeShops: number;
  activeDrivers: number;
};

const EMPTY_STATUS_COUNT: Record<OrderStatus, number> = {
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

/**
 * Админы самбарын үзүүлэлтүүд.
 * Бүх тоог DB талд aggregate/groupBy-аар бодуулж, N+1 query үүсгэхгүй.
 */
export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
  const todayStart = startOfToday();

  const [
    totalOrders,
    todayOrders,
    statusGroups,
    activeDeliveries,
    revenue,
    deliveryEarnings,
    activeShops,
    activeDrivers,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.delivery.count({
      where: { status: { in: ACTIVE_DELIVERY_STATUSES } },
    }),
    prisma.order.aggregate({
      where: { status: "COMPLETED" },
      _sum: { totalAmount: true, deliveryFee: true },
    }),
    prisma.delivery.aggregate({
      where: { status: "COMPLETED" },
      _sum: { driverEarning: true, companyEarning: true },
    }),
    prisma.shop.count({ where: { status: "ACTIVE" } }),
    prisma.driver.count({ where: { status: { not: "INACTIVE" } } }),
  ]);

  const byStatus = { ...EMPTY_STATUS_COUNT };
  for (const group of statusGroups) {
    byStatus[group.status] = group._count._all;
  }

  return {
    totalOrders,
    todayOrders,
    byStatus,
    activeDeliveries,
    totalRevenue: revenue._sum.totalAmount ?? 0,
    companyRevenue: deliveryEarnings._sum.companyEarning ?? 0,
    driverPayout: deliveryEarnings._sum.driverEarning ?? 0,
    activeShops,
    activeDrivers,
  };
}

export type ShopDashboardStats = {
  todayOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalProducts: number;
  lowStockProducts: number;
};

/**
 * Дэлгүүрийн самбарын үзүүлэлтүүд.
 * `shopId` нь ЗААВАЛ session-оос ирнэ — client-ээс ирсэн утга ашиглахгүй.
 */
export async function getShopDashboardStats(
  shopId: string,
): Promise<ShopDashboardStats> {
  const todayStart = startOfToday();

  const [
    todayOrders,
    pendingOrders,
    deliveredOrders,
    cancelledOrders,
    totalProducts,
    lowStockProducts,
  ] = await Promise.all([
    prisma.order.count({ where: { shopId, createdAt: { gte: todayStart } } }),
    prisma.order.count({
      where: { shopId, status: { in: ["PENDING", "ASSIGNED", "ACCEPTED"] } },
    }),
    prisma.order.count({
      where: {
        shopId,
        status: { in: ["DELIVERED", "PAYMENT_CONFIRMED", "COMPLETED"] },
      },
    }),
    prisma.order.count({ where: { shopId, status: "CANCELLED" } }),
    prisma.product.count({ where: { shopId, status: "ACTIVE" } }),
    prisma.product.count({
      where: { shopId, status: "ACTIVE", stock: { lte: 5 } },
    }),
  ]);

  return {
    todayOrders,
    pendingOrders,
    deliveredOrders,
    cancelledOrders,
    totalProducts,
    lowStockProducts,
  };
}

export type DriverDashboardStats = {
  todayDeliveries: number;
  activeDeliveries: number;
  completedToday: number;
  earningsToday: number;
};

/** Жолоочийн самбарын үзүүлэлтүүд. `driverId` session-оос ирнэ. */
export async function getDriverDashboardStats(
  driverId: string,
): Promise<DriverDashboardStats> {
  const todayStart = startOfToday();

  const [todayDeliveries, activeDeliveries, completedToday, earnings] =
    await Promise.all([
      prisma.delivery.count({
        where: { driverId, assignedAt: { gte: todayStart } },
      }),
      prisma.delivery.count({
        where: { driverId, status: { in: ACTIVE_DELIVERY_STATUSES } },
      }),
      prisma.delivery.count({
        where: {
          driverId,
          status: "COMPLETED",
          completedAt: { gte: todayStart },
        },
      }),
      prisma.delivery.aggregate({
        where: {
          driverId,
          status: "COMPLETED",
          completedAt: { gte: todayStart },
        },
        _sum: { driverEarning: true },
      }),
    ]);

  return {
    todayDeliveries,
    activeDeliveries,
    completedToday,
    earningsToday: earnings._sum.driverEarning ?? 0,
  };
}
