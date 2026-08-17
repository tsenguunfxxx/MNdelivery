"use server";

import { revalidatePath } from "next/cache";
import { assertDriver } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma/client";
import { writeAuditLog } from "@/lib/services/audit";
import { confirmPayment } from "@/lib/services/payment";
import { uploadImage } from "@/lib/services/upload";
import {
  acceptDelivery,
  confirmPickup,
  markDelivered,
  markDeliveryFailed,
  setItemPickedUp,
  startDelivery,
} from "@/lib/services/delivery";
import {
  type FormState,
  toActionError,
  toFieldErrors,
} from "@/lib/utils/form";
import {
  deliveryFailSchema,
  deliveryIdSchema,
  pickupItemSchema,
} from "@/lib/validations/delivery";
import { paymentConfirmSchema } from "@/lib/validations/payment";

/** Хүргэлтийн хуудсуудыг сэргээнэ. */
function revalidateDriverViews(deliveryId: string) {
  revalidatePath("/driver/dashboard");
  revalidatePath("/driver/deliveries");
  revalidatePath(`/driver/deliveries/${deliveryId}`);
}

/** 1. Захиалга хүлээн авах */
export async function acceptDeliveryAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, driverId } = await assertDriver();

    const parsed = deliveryIdSchema.safeParse({
      deliveryId: formData.get("deliveryId"),
    });

    if (!parsed.success) return { ok: false, error: "Буруу утга илгээгдлээ." };

    await acceptDelivery(parsed.data.deliveryId, driverId, session.user.id);

    revalidateDriverViews(parsed.data.deliveryId);
    return { ok: true, message: "Захиалгыг хүлээн авлаа." };
  } catch (error) {
    return toActionError(error);
  }
}

/** 2. Бараа тус бүрийг тэмдэглэх */
export async function togglePickupItemAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { driverId } = await assertDriver();

    const parsed = pickupItemSchema.safeParse({
      deliveryId: formData.get("deliveryId"),
      itemId: formData.get("itemId"),
      pickedUp: formData.get("pickedUp"),
    });

    if (!parsed.success) return { ok: false, error: "Буруу утга илгээгдлээ." };

    const { allPickedUp } = await setItemPickedUp(
      parsed.data.deliveryId,
      parsed.data.itemId,
      parsed.data.pickedUp,
      driverId,
    );

    revalidateDriverViews(parsed.data.deliveryId);

    return {
      ok: true,
      message: allPickedUp
        ? "Бүх бараа тэмдэглэгдлээ. Одоо баталгаажуулна уу."
        : undefined,
    };
  } catch (error) {
    return toActionError(error);
  }
}

/** 3. Бараа хүлээн авсныг баталгаажуулах */
export async function confirmPickupAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, driverId } = await assertDriver();

    const parsed = deliveryIdSchema.safeParse({
      deliveryId: formData.get("deliveryId"),
    });

    if (!parsed.success) return { ok: false, error: "Буруу утга илгээгдлээ." };

    await confirmPickup(parsed.data.deliveryId, driverId, session.user.id);

    revalidateDriverViews(parsed.data.deliveryId);
    return { ok: true, message: "Бараа хүлээн авсныг баталгаажууллаа." };
  } catch (error) {
    return toActionError(error);
  }
}

/** 4. Хүргэлт эхлүүлэх */
export async function startDeliveryAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, driverId } = await assertDriver();

    const parsed = deliveryIdSchema.safeParse({
      deliveryId: formData.get("deliveryId"),
    });

    if (!parsed.success) return { ok: false, error: "Буруу утга илгээгдлээ." };

    await startDelivery(parsed.data.deliveryId, driverId, session.user.id);

    revalidateDriverViews(parsed.data.deliveryId);
    return { ok: true, message: "Хүргэлт эхэллээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * 5. Хүргэсэн гэж тэмдэглэх.
 *
 * Баталгаа зураг нь ЗААВАЛ биш — зураггүй ч хүргэлт дуусна.
 */
export async function markDeliveredAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, driverId } = await assertDriver();

    const parsed = deliveryIdSchema.safeParse({
      deliveryId: formData.get("deliveryId"),
    });

    if (!parsed.success) return { ok: false, error: "Буруу утга илгээгдлээ." };

    await markDelivered(parsed.data.deliveryId, driverId, session.user.id);

    revalidateDriverViews(parsed.data.deliveryId);
    return { ok: true, message: "Хүргэлт амжилттай боллоо." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Хүргэлт амжилтгүй болсныг тэмдэглэх */
export async function markFailedAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, driverId } = await assertDriver();

    const parsed = deliveryFailSchema.safeParse({
      deliveryId: formData.get("deliveryId"),
      reason: formData.get("reason"),
    });

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await markDeliveryFailed(
      parsed.data.deliveryId,
      parsed.data.reason,
      driverId,
      session.user.id,
    );

    revalidateDriverViews(parsed.data.deliveryId);
    return { ok: true, message: "Хүргэлт амжилтгүй гэж тэмдэглэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/** 6. Төлбөр баталгаажуулах → захиалга дуусна */
export async function confirmPaymentAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, driverId } = await assertDriver();

    const parsed = paymentConfirmSchema.safeParse({
      deliveryId: formData.get("deliveryId"),
      method: formData.get("method"),
      receivedAmount: formData.get("receivedAmount") ?? undefined,
      reference: formData.get("reference") ?? undefined,
      note: formData.get("note") ?? undefined,
    });

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    // Хүргэлт нь энэ жолоочийнх эсэхийг эндээс шалгаж, orderId-г олно
    const delivery = await prisma.delivery.findFirst({
      where: { id: parsed.data.deliveryId, driverId },
      select: { orderId: true },
    });

    if (!delivery) {
      return { ok: false, error: "Та энэ хүргэлтэд хандах эрхгүй байна." };
    }

    await confirmPayment({
      orderId: delivery.orderId,
      input: {
        method: parsed.data.method,
        receivedAmount: parsed.data.receivedAmount,
        reference: parsed.data.reference,
        note: parsed.data.note,
      },
      actorId: session.user.id,
      driverId,
    });

    revalidateDriverViews(parsed.data.deliveryId);
    revalidatePath("/driver/profile");

    return { ok: true, message: "Төлбөр баталгаажиж, захиалга дууслаа." };
  } catch (error) {
    return toActionError(error);
  }
}

/** 7. Хүргэлтийн баталгаа зураг байршуулах */
export async function uploadDeliveryProofAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, driverId } = await assertDriver();

    const deliveryId = formData.get("deliveryId");
    const file = formData.get("photo");

    if (typeof deliveryId !== "string" || !deliveryId) {
      return { ok: false, error: "Буруу утга илгээгдлээ." };
    }

    if (!(file instanceof File)) {
      return { ok: false, error: "Зураг сонгоно уу." };
    }

    // Зөвхөн ӨӨРИЙН, дуусаагүй хүргэлтэд зураг хавсаргана
    const delivery = await prisma.delivery.findFirst({
      where: { id: deliveryId, driverId },
      select: { id: true, status: true, orderId: true },
    });

    if (!delivery) {
      return { ok: false, error: "Та энэ хүргэлтэд хандах эрхгүй байна." };
    }

    if (delivery.status === "COMPLETED" || delivery.status === "CANCELLED") {
      return { ok: false, error: "Дууссан хүргэлтэд зураг нэмэх боломжгүй." };
    }

    const uploaded = await uploadImage(file, "delivery-proof");

    await prisma.delivery.update({
      where: { id: delivery.id },
      data: { proofImageUrl: uploaded.url },
    });

    await writeAuditLog({
      userId: session.user.id,
      action: "ORDER_UPDATED",
      entityType: "Delivery",
      entityId: delivery.id,
      metadata: { proofImageUrl: uploaded.url, bytes: uploaded.bytes },
    });

    revalidateDriverViews(deliveryId);
    revalidatePath(`/admin/orders/${delivery.orderId}`);
    revalidatePath(`/shop/orders/${delivery.orderId}`);

    return { ok: true, message: "Зураг хадгалагдлаа." };
  } catch (error) {
    return toActionError(error);
  }
}
