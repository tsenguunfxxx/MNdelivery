"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth/guards";
import { assignDriver } from "@/lib/services/delivery";
import { cancelOrder } from "@/lib/services/order";
import { confirmPayment } from "@/lib/services/payment";
import {
  type FormState,
  toActionError,
  toFieldErrors,
} from "@/lib/utils/form";
import { parsePeriod } from "@/lib/utils/period";
import { assignDriverSchema } from "@/lib/validations/delivery";
import { orderCancelSchema } from "@/lib/validations/order";
import { adminPaymentConfirmSchema } from "@/lib/validations/payment";
import {
  driverSettleSchema,
  driverSettlementRevertSchema,
} from "@/lib/validations/settlement";
import {
  revertDriverSettlement,
  settleDriver,
} from "@/lib/services/driver-settlement";

/** Захиалгыг жолоочид оноох / дахин оноох. */
export async function assignDriverAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = assignDriverSchema.safeParse({
      orderId: formData.get("orderId"),
      driverId: formData.get("driverId"),
    });

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await assignDriver(
      parsed.data.orderId,
      parsed.data.driverId,
      session.user.id,
    );

    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${parsed.data.orderId}`);
    revalidatePath("/admin/dashboard");

    return { ok: true, message: "Захиалга жолоочид оноогдлоо." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Админ захиалга цуцлах. */
export async function adminCancelOrderAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = orderCancelSchema.safeParse({
      orderId: formData.get("orderId"),
      reason: formData.get("reason"),
    });

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    // Админ бүх дэлгүүрийн захиалгыг цуцлах эрхтэй тул shopId = null
    await cancelOrder(
      parsed.data.orderId,
      parsed.data.reason,
      null,
      session.user.id,
    );

    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${parsed.data.orderId}`);

    return { ok: true, message: "Захиалга цуцлагдаж, үлдэгдэл буцаагдлаа." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Админ төлбөр баталгаажуулах (банкны шилжүүлэг гэх мэт). */
export async function adminConfirmPaymentAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = adminPaymentConfirmSchema.safeParse({
      orderId: formData.get("orderId"),
      method: formData.get("method"),
      receivedAmount: formData.get("receivedAmount") ?? undefined,
      reference: formData.get("reference") ?? undefined,
      note: formData.get("note") ?? undefined,
    });

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await confirmPayment({
      orderId: parsed.data.orderId,
      input: {
        method: parsed.data.method,
        receivedAmount: parsed.data.receivedAmount,
        reference: parsed.data.reference,
        note: parsed.data.note,
      },
      actorId: session.user.id,
      driverId: null,
    });

    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${parsed.data.orderId}`);
    revalidatePath("/admin/payments");
    revalidatePath("/admin/reports");
    revalidatePath("/admin/dashboard");

    return { ok: true, message: "Төлбөр баталгаажиж, захиалга дууслаа." };
  } catch (error) {
    return toActionError(error);
  }
}

// ─────────────────────────────────────────────────────────────
// ЖОЛООЧИЙН САРЫН ТООЦОО
// ─────────────────────────────────────────────────────────────

/** Жолооч мөнгөө компанид тушаасныг тэмдэглэх. */
export async function settleDriverAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = driverSettleSchema.safeParse({
      driverId: formData.get("driverId"),
      month: formData.get("month"),
      paidAmount: formData.get("paidAmount"),
      note: formData.get("note") ?? undefined,
    });

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    const period = parsePeriod(parsed.data.month);
    if (!period) return { ok: false, error: "Он/сар буруу байна." };

    await settleDriver({
      driverId: parsed.data.driverId,
      period,
      paidAmount: parsed.data.paidAmount,
      note: parsed.data.note,
      actorId: session.user.id,
    });

    revalidatePath("/admin/orders");
    revalidatePath("/admin/reports");

    return {
      ok: true,
      message: `${period.label}-ын тооцоо тушаасан гэж бүртгэгдлээ.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}

/** Буруу тэмдэглэсэн тооцоог буцаах. */
export async function revertDriverSettlementAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = driverSettlementRevertSchema.safeParse({
      driverId: formData.get("driverId"),
      month: formData.get("month"),
    });

    if (!parsed.success) return { ok: false, error: "Буруу утга илгээгдлээ." };

    const period = parsePeriod(parsed.data.month);
    if (!period) return { ok: false, error: "Он/сар буруу байна." };

    await revertDriverSettlement({
      driverId: parsed.data.driverId,
      period,
      actorId: session.user.id,
    });

    revalidatePath("/admin/orders");
    revalidatePath("/admin/reports");

    return { ok: true, message: "Тооцооны тэмдэглэгээ буцаагдлаа." };
  } catch (error) {
    return toActionError(error);
  }
}
