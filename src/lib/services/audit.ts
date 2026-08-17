import type { Prisma } from "@/generated/prisma/client";
import type { UserRole } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma/client";
import {
  buildPaginated,
  DEFAULT_PAGE_SIZE,
  type Paginated,
} from "@/lib/services/pagination";

/** Системд бүртгэгддэг үйлдлүүд */
export type AuditAction =
  | "LOGIN"
  | "LOGOUT"
  | "PASSWORD_CHANGED"
  | "SHOP_REGISTERED"
  | "SHOP_APPROVED"
  | "SHOP_REJECTED"
  | "SHOP_CREATED"
  | "SHOP_UPDATED"
  | "SHOP_DELETED"
  | "DRIVER_CREATED"
  | "DRIVER_UPDATED"
  | "DRIVER_DELETED"
  | "USER_UPDATED"
  | "USER_PASSWORD_RESET"
  | "PRICING_CREATED"
  | "PRICING_UPDATED"
  | "PRODUCT_CREATED"
  | "PRODUCT_UPDATED"
  | "STOCK_CHANGED"
  | "ORDER_CREATED"
  | "ORDER_UPDATED"
  | "ORDER_CANCELLED"
  | "ORDER_COMPLETED"
  | "DRIVER_ASSIGNED"
  | "DRIVER_ACCEPTED"
  | "ORDER_PICKED_UP"
  | "ORDER_DELIVERED"
  | "PAYMENT_CONFIRMED"
  | "DRIVER_SETTLED"
  | "DRIVER_SETTLEMENT_REVERTED"
  | "SHOP_SETTLED"
  | "SHOP_SETTLEMENT_REVERTED";

type AuditInput = {
  userId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
  userAgent?: string | null;
};

/**
 * Audit бичлэг үүсгэнэ.
 *
 * `tx` дамжуулбал тухайн transaction дотор бичигдэнэ — өөрөөр хэлбэл үндсэн
 * үйлдэл амжилтгүй болбол audit бичлэг ч үлдэхгүй (нэг атомик нэгж).
 */
export async function writeAuditLog(
  input: AuditInput,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const db = tx ?? prisma;

  await db.auditLog.create({
    data: {
      userId: input.userId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    },
  });
}

// ─────────────────────────────────────────────────────────────
// ЖАГСААЛТ (зөвхөн ADMIN уншина — эрхийг дуудагч хуудас шалгана)
// ─────────────────────────────────────────────────────────────

/** Шүүлтүүрийн хэсэгт харагдах үйлдлийн бүлгүүд. */
export const AUDIT_ACTION_GROUPS = {
  ALL: [] as AuditAction[],
  AUTH: ["LOGIN", "LOGOUT", "PASSWORD_CHANGED"],
  ORDER: [
    "ORDER_CREATED",
    "ORDER_UPDATED",
    "ORDER_CANCELLED",
    "ORDER_COMPLETED",
  ],
  DELIVERY: [
    "DRIVER_ASSIGNED",
    "DRIVER_ACCEPTED",
    "ORDER_PICKED_UP",
    "ORDER_DELIVERED",
  ],
  PAYMENT: [
    "PAYMENT_CONFIRMED",
    "DRIVER_SETTLED",
    "DRIVER_SETTLEMENT_REVERTED",
    "SHOP_SETTLED",
    "SHOP_SETTLEMENT_REVERTED",
  ],
  INVENTORY: ["PRODUCT_CREATED", "PRODUCT_UPDATED", "STOCK_CHANGED"],
  SETTINGS: [
    "SHOP_REGISTERED",
    "SHOP_APPROVED",
    "SHOP_REJECTED",
    "SHOP_CREATED",
    "SHOP_UPDATED",
    "SHOP_DELETED",
    "DRIVER_CREATED",
    "DRIVER_UPDATED",
    "DRIVER_DELETED",
    "USER_UPDATED",
    "USER_PASSWORD_RESET",
    "PRICING_CREATED",
    "PRICING_UPDATED",
  ],
} satisfies Record<string, AuditAction[]>;

export type AuditActionGroup = keyof typeof AUDIT_ACTION_GROUPS;

export function parseAuditGroup(value: string | undefined): AuditActionGroup {
  return value && value in AUDIT_ACTION_GROUPS
    ? (value as AuditActionGroup)
    : "ALL";
}

export type AuditLogListItem = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Prisma.JsonValue;
  createdAt: Date;
  userName: string | null;
  userEmail: string | null;
  userRole: UserRole | null;
};

type ListAuditLogsParams = {
  group?: AuditActionGroup;
  /** Нэг тодорхой үйлдлээр шүүх (бүлгээс давуу) */
  action?: string;
  /** Хэрэглэгчийн нэр / имэйл / entity ID-аар хайх */
  query?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
};

/** Зөвхөн мэдэгдэж буй үйлдлийг зөвшөөрнө (дурын текст DB рүү орохоос сэргийлнэ). */
export function parseAuditAction(
  value: string | undefined,
): AuditAction | undefined {
  if (!value) return undefined;
  return ALL_AUDIT_ACTIONS.find((action) => action === value);
}

const ALL_AUDIT_ACTIONS: AuditAction[] = Object.entries(AUDIT_ACTION_GROUPS)
  .filter(([key]) => key !== "ALL")
  .flatMap(([, actions]) => actions);

export async function listAuditLogs({
  group = "ALL",
  action,
  query = "",
  from,
  to,
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: ListAuditLogsParams): Promise<Paginated<AuditLogListItem>> {
  const actions = AUDIT_ACTION_GROUPS[group];

  const where: Prisma.AuditLogWhereInput = {
    ...(action
      ? { action }
      : actions.length > 0
        ? { action: { in: actions } }
        : {}),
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
            { entityId: query },
            { action: { contains: query, mode: "insensitive" as const } },
            { entityType: { contains: query, mode: "insensitive" as const } },
            {
              user: { name: { contains: query, mode: "insensitive" as const } },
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

  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        createdAt: true,
        user: { select: { name: true, email: true, role: true } },
      },
    }),
  ]);

  const items: AuditLogListItem[] = logs.map((log) => ({
    id: log.id,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    metadata: log.metadata,
    createdAt: log.createdAt,
    userName: log.user?.name ?? null,
    userEmail: log.user?.email ?? null,
    userRole: log.user?.role ?? null,
  }));

  return buildPaginated(items, total, page, pageSize);
}

/** Бүлэг тус бүрийн бичлэгийн тоо (табны дэргэд харагдана). */
export async function countAuditLogsByGroup(): Promise<
  Record<AuditActionGroup, number>
> {
  const groups = await prisma.auditLog.groupBy({
    by: ["action"],
    _count: { _all: true },
  });

  const counts = {
    ALL: 0,
    AUTH: 0,
    ORDER: 0,
    DELIVERY: 0,
    PAYMENT: 0,
    INVENTORY: 0,
    SETTINGS: 0,
  } satisfies Record<AuditActionGroup, number>;

  for (const row of groups) {
    counts.ALL += row._count._all;

    for (const [key, actions] of Object.entries(AUDIT_ACTION_GROUPS)) {
      if (key === "ALL") continue;
      if ((actions as string[]).includes(row.action)) {
        counts[key as AuditActionGroup] += row._count._all;
      }
    }
  }

  return counts;
}
