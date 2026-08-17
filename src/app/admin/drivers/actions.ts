"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth/guards";
import {
  createDriver,
  setDriverStatus,
  updateDriver,
} from "@/lib/services/driver";
import {
  type FormState,
  toActionError,
  toFieldErrors,
} from "@/lib/utils/form";
import { DRIVER_STATUS_LABEL } from "@/lib/utils/labels";
import {
  driverCreateSchema,
  driverStatusSchema,
  driverUpdateSchema,
} from "@/lib/validations/driver";

/** Шинэ жолооч бүртгэх. */
export async function createDriverAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = driverCreateSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await createDriver(parsed.data, session.user.id);

    revalidatePath("/admin/drivers");
    return { ok: true, message: "Жолооч амжилттай бүртгэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Жолоочийн мэдээлэл засах. */
export async function updateDriverAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = driverUpdateSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await updateDriver(parsed.data, session.user.id);

    revalidatePath("/admin/drivers");
    return { ok: true, message: "Жолоочийн мэдээлэл шинэчлэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Жолоочийн төлөв солих (Сул / Завгүй / Офлайн / Идэвхгүй). */
export async function setDriverStatusAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = driverStatusSchema.safeParse({
      id: formData.get("id"),
      status: formData.get("status"),
    });

    if (!parsed.success) {
      return { ok: false, error: "Буруу утга илгээгдлээ." };
    }

    await setDriverStatus(parsed.data.id, parsed.data.status, session.user.id);

    revalidatePath("/admin/drivers");
    return {
      ok: true,
      message: `Төлөв "${DRIVER_STATUS_LABEL[parsed.data.status]}" болж өөрчлөгдлөө.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}
