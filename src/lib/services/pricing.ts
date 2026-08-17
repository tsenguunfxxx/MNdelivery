import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma/client";
import { TRANSACTION_OPTIONS } from "@/lib/prisma/transaction";
import { writeAuditLog } from "@/lib/services/audit";
import type {
  PricingCreateInput,
  PricingUpdateInput,
} from "@/lib/validations/pricing";

export type ResolvedDeliveryFee = {
  /** Хэрэглэгчээс авах хүргэлтийн үнэ (₮) */
  baseFee: number;
  /** Жолоочид ногдох хэсэг (₮) */
  driverFee: number;
  /** Компанид үлдэх хэсэг (₮) */
  companyFee: number;
  /** Аль дүрэм хэрэглэгдсэн бэ */
  pricingId: string | null;
  pricingName: string;
};

/** Дүрэм огт олдоогүй үед хэрэглэх утга (систем зогсохоос сэргийлнэ) */
const FALLBACK: ResolvedDeliveryFee = {
  baseFee: 5_000,
  driverFee: 1_000,
  companyFee: 4_000,
  pricingId: null,
  pricingName: "Үндсэн тариф (дүрэм тохируулаагүй)",
};

/**
 * Хүргэлтийн үнийг тооцно.
 *
 * Үнэ КОД ДОТОР HARDCODE ХИЙГДЭХГҮЙ — `DeliveryPricing` хүснэгтээс
 * дараах дарааллаар сонгоно:
 *   1. SHOP      — тухайн дэлгүүрт тусгайлан тогтоосон (priority өндөр)
 *   2. DISTRICT  — тухайн дүүрэгт тогтоосон
 *   3. DEFAULT   — нийтлэг тариф
 *
 * Ижил түвшинд олон дүрэм байвал `priority` өндөр, дараа нь хамгийн сүүлд
 * үүссэн нь сонгогдоно.
 */
export async function resolveDeliveryFee(params: {
  shopId: string;
  district?: string | null;
}): Promise<ResolvedDeliveryFee> {
  const now = new Date();

  const validityFilter: Prisma.DeliveryPricingWhereInput = {
    isActive: true,
    effectiveFrom: { lte: now },
    OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }],
  };

  const rule = await prisma.deliveryPricing.findFirst({
    where: {
      AND: [
        validityFilter,
        {
          OR: [
            { scope: "SHOP", shopId: params.shopId },
            ...(params.district
              ? [
                  {
                    scope: "DISTRICT" as const,
                    district: params.district,
                  },
                ]
              : []),
            { scope: "DEFAULT" },
          ],
        },
      ],
    },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    select: { id: true, name: true, baseFee: true, driverFee: true },
  });

  if (!rule) return FALLBACK;

  return {
    baseFee: rule.baseFee,
    driverFee: rule.driverFee,
    companyFee: rule.baseFee - rule.driverFee,
    pricingId: rule.id,
    pricingName: rule.name,
  };
}

/**
 * Хүргэлтийн үнийг НЭГ query-ээр бодож буцаана.
 *
 * Захиалга үүсгэх формд бүс солиход дүнг шууд харуулахад ашиглана
 * (сервер рүү нэмэлт хүсэлт явуулахгүй). Эцсийн үнийг сервер дахин бодно.
 *
 * ЖИЧ: `byDistrict` нь ЗӨВХӨН тусгай дүрэмтэй бүсүүдийг агуулна. Бүх 339
 * бүсийг жагсаавал client рүү дэмий өгөгдөл явна — дүрэмгүй бүсэд client
 * `fallback`-ыг ашиглана.
 */
export async function getDeliveryFeeMap(
  shopId: string,
): Promise<{ byDistrict: Record<string, number>; fallback: number }> {
  const now = new Date();

  const rules = await prisma.deliveryPricing.findMany({
    where: {
      isActive: true,
      effectiveFrom: { lte: now },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }],
      AND: [
        {
          OR: [
            { scope: "SHOP", shopId },
            { scope: "DISTRICT" },
            { scope: "DEFAULT" },
          ],
        },
      ],
    },
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    select: {
      scope: true,
      district: true,
      baseFee: true,
    },
  });

  // Жагсаалт нь priority-аар эрэмбэлэгдсэн тул ЭХНИЙ таарсан дүрэм ялна
  const shopRule = rules.find((rule) => rule.scope === "SHOP");
  const defaultRule = rules.find((rule) => rule.scope === "DEFAULT");
  const fallback =
    shopRule?.baseFee ?? defaultRule?.baseFee ?? FALLBACK.baseFee;

  const byDistrict: Record<string, number> = {};

  // SHOP дүрэм байвал бүх бүсэд давамгайлна (priority өндөр) — тэр
  // тохиолдолд бүсийн онцгой үнэ утгагүй болно
  if (!shopRule) {
    for (const rule of rules) {
      if (rule.scope !== "DISTRICT" || !rule.district) continue;
      // Эрэмбэлэгдсэн тул ЭХНИЙ таарсан дүрэм ялна
      byDistrict[rule.district] ??= rule.baseFee;
    }
  }

  return { byDistrict, fallback };
}

export type DeliveryPricingItem = {
  id: string;
  name: string;
  scope: "DEFAULT" | "DISTRICT" | "SHOP";
  district: string | null;
  shopId: string | null;
  shopName: string | null;
  baseFee: number;
  driverFee: number;
  companyFee: number;
  priority: number;
  isActive: boolean;
};

/** Бүх үнийн дүрмийг эрэмбээр нь буцаана (Admin тохиргоо). */
export async function listDeliveryPricings(): Promise<DeliveryPricingItem[]> {
  const rules = await prisma.deliveryPricing.findMany({
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      scope: true,
      district: true,
      shopId: true,
      baseFee: true,
      driverFee: true,
      priority: true,
      isActive: true,
      shop: { select: { name: true } },
    },
  });

  return rules.map((rule) => ({
    id: rule.id,
    name: rule.name,
    scope: rule.scope,
    district: rule.district,
    shopId: rule.shopId,
    shopName: rule.shop?.name ?? null,
    baseFee: rule.baseFee,
    driverFee: rule.driverFee,
    companyFee: rule.baseFee - rule.driverFee,
    priority: rule.priority,
    isActive: rule.isActive,
  }));
}

// ─────────────────────────────────────────────────────────────
// ДҮРЭМ УДИРДАХ (Admin)
// ─────────────────────────────────────────────────────────────

/** scope-д тохирохгүй талбарыг null болгож цэвэрлэнэ. */
function normalizeScopeFields(input: PricingCreateInput) {
  return {
    district: input.scope === "DISTRICT" ? (input.district ?? null) : null,
    shopId: input.scope === "SHOP" ? (input.shopId ?? null) : null,
  };
}

export async function createDeliveryPricing(
  input: PricingCreateInput,
  actorId: string,
): Promise<void> {
  const scoped = normalizeScopeFields(input);

  await prisma.$transaction(async (tx) => {
    const rule = await tx.deliveryPricing.create({
      data: {
        name: input.name,
        scope: input.scope,
        district: scoped.district,
        shopId: scoped.shopId,
        baseFee: input.baseFee,
        driverFee: input.driverFee,
        priority: input.priority,
        isActive: true,
      },
      select: { id: true, name: true },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "PRICING_CREATED",
        entityType: "DeliveryPricing",
        entityId: rule.id,
        metadata: {
          name: rule.name,
          scope: input.scope,
          baseFee: input.baseFee,
          driverFee: input.driverFee,
        },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

export async function updateDeliveryPricing(
  input: PricingUpdateInput,
  actorId: string,
): Promise<void> {
  const scoped = normalizeScopeFields(input);

  await prisma.$transaction(async (tx) => {
    await tx.deliveryPricing.update({
      where: { id: input.id },
      data: {
        name: input.name,
        scope: input.scope,
        district: scoped.district,
        shopId: scoped.shopId,
        baseFee: input.baseFee,
        driverFee: input.driverFee,
        priority: input.priority,
      },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "PRICING_UPDATED",
        entityType: "DeliveryPricing",
        entityId: input.id,
        metadata: {
          name: input.name,
          baseFee: input.baseFee,
          driverFee: input.driverFee,
        },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}

export async function setDeliveryPricingActive(
  id: string,
  isActive: boolean,
  actorId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.deliveryPricing.update({
      where: { id },
      data: { isActive },
    });

    await writeAuditLog(
      {
        userId: actorId,
        action: "PRICING_UPDATED",
        entityType: "DeliveryPricing",
        entityId: id,
        metadata: { isActive },
      },
      tx,
    );
  }, TRANSACTION_OPTIONS);
}
