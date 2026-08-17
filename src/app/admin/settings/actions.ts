"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth/guards";
import {
  createDeliveryPricing,
  setDeliveryPricingActive,
  updateDeliveryPricing,
} from "@/lib/services/pricing";
import {
  type FormState,
  toActionError,
  toFieldErrors,
} from "@/lib/utils/form";
import {
  pricingCreateSchema,
  pricingToggleSchema,
  pricingUpdateSchema,
} from "@/lib/validations/pricing";

/** Шинэ хүргэлтийн үнийн дүрэм. */
export async function createPricingAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = pricingCreateSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await createDeliveryPricing(parsed.data, session.user.id);

    revalidatePath("/admin/settings");
    return { ok: true, message: "Үнийн дүрэм нэмэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Үнийн дүрэм засах. */
export async function updatePricingAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = pricingUpdateSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await updateDeliveryPricing(parsed.data, session.user.id);

    revalidatePath("/admin/settings");
    return { ok: true, message: "Үнийн дүрэм шинэчлэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Дүрмийг идэвхжүүлэх / унтраах. */
export async function togglePricingAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = pricingToggleSchema.safeParse({
      id: formData.get("id"),
      isActive: formData.get("isActive"),
    });

    if (!parsed.success) {
      return { ok: false, error: "Буруу утга илгээгдлээ." };
    }

    await setDeliveryPricingActive(
      parsed.data.id,
      parsed.data.isActive,
      session.user.id,
    );

    revalidatePath("/admin/settings");
    return {
      ok: true,
      message: parsed.data.isActive
        ? "Дүрэм идэвхжлээ."
        : "Дүрэм унтарлаа.",
    };
  } catch (error) {
    return toActionError(error);
  }
}
