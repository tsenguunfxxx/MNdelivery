import { prisma } from "@/lib/prisma/client";
import { TRANSACTION_OPTIONS } from "@/lib/prisma/transaction";
import { writeAuditLog } from "@/lib/services/audit";
import { notifyDriver } from "@/lib/services/notification";
import { formatCurrency } from "@/lib/utils/format";
import { currentPeriod, type Period } from "@/lib/utils/period";

/**
 * ЖОЛООЧИЙН САРЫН ТООЦОО
 *
 * Жолооч бэлэн мөнгөөр төлсөн захиалгын мөнгийг ХЭРЭГЛЭГЧЭЭС бүтнээр нь
 * авдаг (бараа + хүргэлт). Түүнээс өөрийн хувь (driverEarning) нь жолоочид
 * үлдэж, ҮЛДСЭНИЙГ нь компанид тушаана:
 *
 *     Компанид тушаах = Бэлнээр авсан нийт − Жолоочийн орлого
 *
 * Хэрэв жолооч тухайн сард бэлэн мөнгө бага авсан бол (QPay/шилжүүлэг
 * давамгайлсан) энэ тоо СӨРӨГ гарна — тэр тохиолдолд компани жолоочид
 * өгөх өртэй гэсэн үг.
 */

export type DriverSettlementSummary = {
  driverId: string;
  driverName: string;
  period: Period;
  /** Тухайн сард дуусгасан хүргэлт */
  deliveryCount: number;
  /** Бэлнээр хэрэглэгчээс авсан нийт мөнгө (₮) */
  cashCollected: number;
  /** Бэлэн бус (QPay, шилжүүлэг, урьдчилсан) захиалгын дүн (₮) */
  nonCashAmount: number;
  /** Жолоочид ногдох хувь (₮) */
  driverEarning: number;
  /** Компанид тушаах ёстой дүн (₮). Сөрөг бол компани жолоочид өгнө */
  amountDue: number;
  /** Аль хэдийн тэмдэглэсэн тооцоо (байвал) */
  settlement: DriverSettlementRecord | null;
};

export type DriverSettlementRecord = {
  id: string;
  deliveryCount: number;
  cashCollected: number;
  driverEarning: number;
  amountDue: number;
  paidAmount: number;
  note: string | null;
  settledAt: Date;
  settledByName: string | null;
};

/**
 * Тухайн жолоочийн тухайн сарын тооцоог БОДИТ өгөгдлөөс бодно.
 *
 * Тэмдэглэгдсэн тооцоо байвал түүнийг ч хамт буцаана — UI нь бодит тоо
 * болон тэмдэглэсэн тоо хоёрыг харьцуулж харуулах боломжтой.
 */
export async function getDriverSettlement(
  driverId: string,
  period: Period,
): Promise<DriverSettlementSummary | null> {
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
    select: { id: true, name: true },
  });

  if (!driver) return null;

  const deliveryWhere = {
    driverId,
    status: "COMPLETED" as const,
    completedAt: { gte: period.from, lte: period.to },
  };

  const [totals, cash, nonCash, existing] = await Promise.all([
    prisma.delivery.aggregate({
      where: deliveryWhere,
      _count: { _all: true },
      _sum: { driverEarning: true },
    }),
    // Мөнгөн дүн нь Order дээр байдаг тул Order талаас нь нэгтгэнэ
    prisma.order.aggregate({
      where: { paymentMethod: "CASH", delivery: deliveryWhere },
      _sum: { totalAmount: true },
    }),
    prisma.order.aggregate({
      where: { paymentMethod: { not: "CASH" }, delivery: deliveryWhere },
      _sum: { totalAmount: true },
    }),
    prisma.driverSettlement.findUnique({
      where: {
        driverId_periodYear_periodMonth: {
          driverId,
          periodYear: period.year,
          periodMonth: period.month,
        },
      },
      select: {
        id: true,
        deliveryCount: true,
        cashCollected: true,
        driverEarning: true,
        amountDue: true,
        paidAmount: true,
        note: true,
        settledAt: true,
        settledBy: { select: { name: true } },
      },
    }),
  ]);

  const cashCollected = cash._sum.totalAmount ?? 0;
  const driverEarning = totals._sum.driverEarning ?? 0;

  return {
    driverId: driver.id,
    driverName: driver.name,
    period,
    deliveryCount: totals._count._all,
    cashCollected,
    nonCashAmount: nonCash._sum.totalAmount ?? 0,
    driverEarning,
    amountDue: cashCollected - driverEarning,
    settlement: existing
      ? {
          id: existing.id,
          deliveryCount: existing.deliveryCount,
          cashCollected: existing.cashCollected,
          driverEarning: existing.driverEarning,
          amountDue: existing.amountDue,
          paidAmount: existing.paidAmount,
          note: existing.note,
          settledAt: existing.settledAt,
          settledByName: existing.settledBy?.name ?? null,
        }
      : null,
  };
}

/**
 * "Тушаасан" гэж тэмдэглэх.
 *
 * АЮУЛГҮЙ БАЙДАЛ: тооцооны бүх тоог ЭНД сервер талд дахин бодно —
 * client-ээс зөвхөн бодитоор тушаасан дүн болон тэмдэглэл ирнэ.
 */
export async function settleDriver(params: {
  driverId: string;
  period: Period;
  paidAmount: number;
  note?: string;
  actorId: string;
}): Promise<void> {
  const { driverId, period, paidAmount, note, actorId } = params;

  const now = currentPeriod();

  // Ирээдүйн сарын тооцоо хаах нь утгагүй
  if (
    period.year > now.year ||
    (period.year === now.year && period.month > now.month)
  ) {
    throw new Error("Ирээдүйн сарын тооцоо хийх боломжгүй.");
  }

  const summary = await getDriverSettlement(driverId, period);

  if (!summary) throw new Error("Жолооч олдсонгүй.");

  if (summary.deliveryCount === 0) {
    throw new Error(
      `${period.label}-д дууссан хүргэлт байхгүй тул тооцоо хийх шаардлагагүй.`,
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.driverSettlement.upsert({
      where: {
        driverId_periodYear_periodMonth: {
          driverId,
          periodYear: period.year,
          periodMonth: period.month,
        },
      },
      create: {
        driverId,
        periodYear: period.year,
        periodMonth: period.month,
        deliveryCount: summary.deliveryCount,
        cashCollected: summary.cashCollected,
        driverEarning: summary.driverEarning,
        amountDue: summary.amountDue,
        paidAmount,
        note: note || null,
        settledAt: new Date(),
        settledById: actorId,
      },
      update: {
        deliveryCount: summary.deliveryCount,
        cashCollected: summary.cashCollected,
        driverEarning: summary.driverEarning,
        amountDue: summary.amountDue,
        paidAmount,
        note: note || null,
        settledAt: new Date(),
        settledById: actorId,
      },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "DRIVER_SETTLED",
        entityType: "Driver",
        entityId: driverId,
        metadata: {
          driverName: summary.driverName,
          period: period.value,
          deliveryCount: summary.deliveryCount,
          amountDue: summary.amountDue,
          paidAmount,
        },
      },
      tx,
    );

    await notifyDriver(
      driverId,
      {
        type: "SYSTEM",
        title: "Сарын тооцоо хаагдлаа",
        message: `${period.label} — ${formatCurrency(paidAmount)} тушаасан гэж бүртгэгдлээ.`,
        entityType: "DriverSettlement",
        entityId: driverId,
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/** Тэмдэглэгээг буцаах (буруу тэмдэглэсэн үед). */
export async function revertDriverSettlement(params: {
  driverId: string;
  period: Period;
  actorId: string;
}): Promise<void> {
  const { driverId, period, actorId } = params;

  await prisma.$transaction(async (tx) => {
    const deleted = await tx.driverSettlement.deleteMany({
      where: {
        driverId,
        periodYear: period.year,
        periodMonth: period.month,
      },
    });

    if (deleted.count === 0) {
      throw new Error("Тухайн сарын тооцоо олдсонгүй.");
    }

    await writeAuditLog(
      {
        userId: actorId,
        action: "DRIVER_SETTLEMENT_REVERTED",
        entityType: "Driver",
        entityId: driverId,
        metadata: { period: period.value },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

export type DriverSettlementHistoryItem = {
  id: string;
  periodYear: number;
  periodMonth: number;
  deliveryCount: number;
  amountDue: number;
  paidAmount: number;
  settledAt: Date;
  settledByName: string | null;
};

/** Тухайн жолоочийн өмнөх тооцоонууд (сүүлийн 12 сар). */
export async function listDriverSettlements(
  driverId: string,
): Promise<DriverSettlementHistoryItem[]> {
  const rows = await prisma.driverSettlement.findMany({
    where: { driverId },
    orderBy: [{ periodYear: "desc" }, { periodMonth: "desc" }],
    take: 12,
    select: {
      id: true,
      periodYear: true,
      periodMonth: true,
      deliveryCount: true,
      amountDue: true,
      paidAmount: true,
      settledAt: true,
      settledBy: { select: { name: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    deliveryCount: row.deliveryCount,
    amountDue: row.amountDue,
    paidAmount: row.paidAmount,
    settledAt: row.settledAt,
    settledByName: row.settledBy?.name ?? null,
  }));
}
