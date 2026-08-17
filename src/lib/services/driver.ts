import type { Prisma } from "@/generated/prisma/client";
import type { DriverStatus, VehicleType } from "@/generated/prisma/enums";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma/client";
import { TRANSACTION_OPTIONS } from "@/lib/prisma/transaction";
import { writeAuditLog } from "@/lib/services/audit";
import { ACTIVE_DELIVERY_STATUSES } from "@/lib/services/order-status";
import {
  buildPaginated,
  DEFAULT_PAGE_SIZE,
  type Paginated,
} from "@/lib/services/pagination";
import type {
  DriverCreateInput,
  DriverUpdateInput,
} from "@/lib/validations/driver";

export type DriverListItem = {
  id: string;
  name: string;
  phone: string;
  vehicleType: VehicleType;
  vehicleNumber: string | null;
  status: DriverStatus;
  createdAt: Date;
  email: string;
  activeDeliveries: number;
  completedDeliveries: number;
};

type ListDriversParams = {
  query?: string;
  status?: DriverStatus | "ALL";
  page?: number;
  pageSize?: number;
};

/** Жолоочийн жагсаалт — хайлт, төлвийн шүүлт, хуудаслалттай. */
export async function listDrivers({
  query = "",
  status = "ALL",
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: ListDriversParams): Promise<Paginated<DriverListItem>> {
  const where: Prisma.DriverWhereInput = {
    ...(status !== "ALL" ? { status } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { phone: { contains: query } },
            {
              vehicleNumber: { contains: query, mode: "insensitive" as const },
            },
            {
              user: {
                email: { contains: query, mode: "insensitive" as const },
              },
            },
          ],
        }
      : {}),
  };

  const [total, drivers] = await Promise.all([
    prisma.driver.count({ where }),
    prisma.driver.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        phone: true,
        vehicleType: true,
        vehicleNumber: true,
        status: true,
        createdAt: true,
        user: { select: { email: true } },
        _count: {
          select: {
            deliveries: { where: { status: { in: ACTIVE_DELIVERY_STATUSES } } },
          },
        },
      },
    }),
  ]);

  // Дууссан хүргэлтийн тоог нэг groupBy-аар авна (жолооч бүрт query явуулахгүй)
  const driverIds = drivers.map((driver) => driver.id);
  const completedGroups =
    driverIds.length > 0
      ? await prisma.delivery.groupBy({
          by: ["driverId"],
          where: { driverId: { in: driverIds }, status: "COMPLETED" },
          _count: { _all: true },
        })
      : [];

  const completedByDriver = new Map(
    completedGroups.map((group) => [group.driverId, group._count._all]),
  );

  const items: DriverListItem[] = drivers.map((driver) => ({
    id: driver.id,
    name: driver.name,
    phone: driver.phone,
    vehicleType: driver.vehicleType,
    vehicleNumber: driver.vehicleNumber,
    status: driver.status,
    createdAt: driver.createdAt,
    email: driver.user.email,
    activeDeliveries: driver._count.deliveries,
    completedDeliveries: completedByDriver.get(driver.id) ?? 0,
  }));

  return buildPaginated(items, total, page, pageSize);
}

/** Төлвөөр ангилсан жолоочийн тоо. */
export async function countDriversByStatus(): Promise<
  Record<DriverStatus | "ALL", number>
> {
  const groups = await prisma.driver.groupBy({
    by: ["status"],
    _count: { _all: true },
  });

  const counts: Record<DriverStatus | "ALL", number> = {
    ALL: 0,
    AVAILABLE: 0,
    BUSY: 0,
    OFFLINE: 0,
    INACTIVE: 0,
  };

  for (const group of groups) {
    counts[group.status] = group._count._all;
    counts.ALL += group._count._all;
  }

  return counts;
}

/** Жолооч + DRIVER нэвтрэх эрхийг нэг transaction-д үүсгэнэ. */
export async function createDriver(
  input: DriverCreateInput,
  actorId: string,
): Promise<{ id: string }> {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existingUser) {
    throw new Error("Энэ имэйл хаягаар бүртгэл үүссэн байна.");
  }

  const passwordHash = await hashPassword(input.password);

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash,
        role: "DRIVER",
      },
      select: { id: true },
    });

    const driver = await tx.driver.create({
      data: {
        userId: user.id,
        name: input.name,
        phone: input.phone,
        vehicleType: input.vehicleType,
        vehicleNumber: input.vehicleNumber || null,
        status: "OFFLINE",
      },
      select: { id: true, name: true },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "DRIVER_CREATED",
        entityType: "Driver",
        entityId: driver.id,
        metadata: { name: driver.name, email: input.email },
      },
      tx,
    );

    return { id: driver.id };
  }, TRANSACTION_OPTIONS);
}

/** Жолоочийн мэдээлэл засах — User дээрх нэр/утсыг мөн ижилтгэнэ. */
export async function updateDriver(
  input: DriverUpdateInput,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const driver = await tx.driver.update({
      where: { id: input.id },
      data: {
        name: input.name,
        phone: input.phone,
        vehicleType: input.vehicleType,
        vehicleNumber: input.vehicleNumber || null,
      },
      select: { id: true, name: true, userId: true },
    });

    await tx.user.update({
      where: { id: driver.userId },
      data: { name: input.name, phone: input.phone },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "DRIVER_UPDATED",
        entityType: "Driver",
        entityId: driver.id,
        metadata: { name: driver.name },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/**
 * Жолоочийн төлөв солих.
 *
 * Идэвхтэй хүргэлттэй жолоочийг идэвхгүй болгохыг хориглоно — эс бөгөөс
 * хүргэлт эзэнгүй үлдэнэ.
 */
export async function setDriverStatus(
  id: string,
  status: DriverStatus,
  actorId: string,
): Promise<void> {
  if (status === "INACTIVE") {
    const activeCount = await prisma.delivery.count({
      where: { driverId: id, status: { in: ACTIVE_DELIVERY_STATUSES } },
    });

    if (activeCount > 0) {
      throw new Error(
        "Энэ жолооч дуусаагүй хүргэлттэй тул идэвхгүй болгох боломжгүй.",
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    const driver = await tx.driver.update({
      where: { id },
      data: { status },
      select: { id: true, name: true, userId: true },
    });

    // Идэвхгүй жолооч системд нэвтрэхгүй байх ёстой
    await tx.user.update({
      where: { id: driver.userId },
      data: { status: status === "INACTIVE" ? "INACTIVE" : "ACTIVE" },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "DRIVER_UPDATED",
        entityType: "Driver",
        entityId: driver.id,
        metadata: { name: driver.name, status },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

/** Шүүлтүүрийн сонголтод зориулсан хөнгөн жагсаалт (id + нэр). */
export async function listDriverOptions(): Promise<
  { value: string; label: string }[]
> {
  const drivers = await prisma.driver.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return drivers.map((driver) => ({ value: driver.id, label: driver.name }));
}
