"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth/guards";
import {
  createShop,
  decideShopRegistration,
  setShopStatus,
  updateShop,
} from "@/lib/services/shop";
import {
  type FormState,
  toActionError,
  toFieldErrors,
} from "@/lib/utils/form";
import {
  shopCreateSchema,
  shopDecisionSchema,
  shopStatusSchema,
  shopUpdateSchema,
} from "@/lib/validations/shop";

/** Шинэ дэлгүүр бүртгэх. */
export async function createShopAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    // 1-р мөрөнд эрх шалгана — ADMIN биш бол цааш явахгүй
    const session = await assertAdmin();

    const parsed = shopCreateSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await createShop(parsed.data, session.user.id);

    revalidatePath("/admin/shops");
    return { ok: true, message: "Дэлгүүр амжилттай бүртгэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Дэлгүүрийн мэдээлэл засах. */
export async function updateShopAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = shopUpdateSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await updateShop(parsed.data, session.user.id);

    revalidatePath("/admin/shops");
    return { ok: true, message: "Дэлгүүрийн мэдээлэл шинэчлэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Дэлгүүрийг идэвхжүүлэх / идэвхгүй болгох. */
export async function setShopStatusAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = shopStatusSchema.safeParse({
      id: formData.get("id"),
      status: formData.get("status"),
    });

    if (!parsed.success) {
      return { ok: false, error: "Буруу утга илгээгдлээ." };
    }

    await setShopStatus(parsed.data.id, parsed.data.status, session.user.id);

    revalidatePath("/admin/shops");
    return {
      ok: true,
      message:
        parsed.data.status === "ACTIVE"
          ? "Дэлгүүр идэвхжлээ."
          : "Дэлгүүр идэвхгүй боллоо.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

/** Бүртгүүлэх хүсэлтийг зөвшөөрөх / татгалзах. */
export async function decideShopRegistrationAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = shopDecisionSchema.safeParse({
      id: formData.get("id"),
      decision: formData.get("decision"),
      reason: formData.get("reason") ?? "",
    });

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await decideShopRegistration(
      parsed.data.id,
      parsed.data.decision,
      parsed.data.reason ?? "",
      session.user.id,
    );

    revalidatePath("/admin/shops");
    revalidatePath("/admin/dashboard");
    return {
      ok: true,
      message:
        parsed.data.decision === "APPROVE"
          ? "Дэлгүүр баталгаажиж, нэвтрэх эрх нээгдлээ."
          : "Хүсэлтийг татгалзлаа.",
    };
  } catch (error) {
    return toActionError(error);
  }
}
