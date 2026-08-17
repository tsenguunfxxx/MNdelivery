"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth/guards";
import {
  revertShopSettlement,
  settleShop,
} from "@/lib/services/shop-settlement";
import {
  type FormState,
  toActionError,
  toFieldErrors,
} from "@/lib/utils/form";
import { parsePeriod } from "@/lib/utils/period";
import {
  shopSettleSchema,
  shopSettlementRevertSchema,
} from "@/lib/validations/settlement";

/** Дэлгүүрт борлуулалтын мөнгө шилжүүлснийг тэмдэглэх. */
export async function settleShopAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = shopSettleSchema.safeParse({
      shopId: formData.get("shopId"),
      month: formData.get("month"),
      paidAmount: formData.get("paidAmount"),
      reference: formData.get("reference") ?? undefined,
      note: formData.get("note") ?? undefined,
    });

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    const period = parsePeriod(parsed.data.month);
    if (!period) return { ok: false, error: "Он/сар буруу байна." };

    await settleShop({
      shopId: parsed.data.shopId,
      period,
      paidAmount: parsed.data.paidAmount,
      reference: parsed.data.reference,
      note: parsed.data.note,
      actorId: session.user.id,
    });

    revalidatePath("/admin/shops/sales");
    revalidatePath("/admin/reports");

    return {
      ok: true,
      message: `${period.label}-ын шилжүүлэг бүртгэгдлээ.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}

/** Буруу тэмдэглэсэн шилжүүлгийг буцаах. */
export async function revertShopSettlementAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = shopSettlementRevertSchema.safeParse({
      shopId: formData.get("shopId"),
      month: formData.get("month"),
    });

    if (!parsed.success) return { ok: false, error: "Буруу утга илгээгдлээ." };

    const period = parsePeriod(parsed.data.month);
    if (!period) return { ok: false, error: "Он/сар буруу байна." };

    await revertShopSettlement({
      shopId: parsed.data.shopId,
      period,
      actorId: session.user.id,
    });

    revalidatePath("/admin/shops/sales");
    revalidatePath("/admin/reports");

    return { ok: true, message: "Шилжүүлгийн тэмдэглэгээ буцаагдлаа." };
  } catch (error) {
    return toActionError(error);
  }
}
