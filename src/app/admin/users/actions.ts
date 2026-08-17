"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth/guards";
import {
  deleteDriver,
  deleteShop,
  resetUserPassword,
  updateUser,
} from "@/lib/services/user";
import { type FormState, toActionError, toFieldErrors } from "@/lib/utils/form";
import {
  deleteEntitySchema,
  userPasswordResetSchema,
  userUpdateSchema,
} from "@/lib/validations/user";

/** Бүх хэрэглэгчийн жагсаалтад нөлөөлөх хуудсуудыг сэргээнэ. */
function revalidateUserViews() {
  revalidatePath("/admin/users");
  revalidatePath("/admin/shops");
  revalidatePath("/admin/drivers");
}

/** Хэрэглэгчийн мэдээлэл засах. */
export async function updateUserAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = userUpdateSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await updateUser(parsed.data, session.user.id);

    revalidateUserViews();
    return { ok: true, message: "Хэрэглэгчийн мэдээлэл шинэчлэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Хэрэглэгчийн нууц үгийг шинэчлэх.
 *
 * Хариуд нь шинэ нууц үгийг буцаана — админ нэг удаа хараад хэрэглэгчдээ
 * дамжуулах зорилготой. Хадгалагдсан утга нь bcrypt hash тул дараа нь
 * дахин харах боломжгүй.
 */
export async function resetUserPasswordAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = userPasswordResetSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    const { email } = await resetUserPassword(parsed.data, session.user.id);

    revalidatePath("/admin/users");
    return {
      ok: true,
      message: `${email} хэрэглэгчийн нууц үг шинэчлэгдлээ.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}

/** Жолоочийг бүрмөсөн устгах. */
export async function deleteDriverAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = deleteEntitySchema.safeParse({ id: formData.get("id") });
    if (!parsed.success) return { ok: false, error: "Буруу утга илгээгдлээ." };

    await deleteDriver(parsed.data.id, session.user.id);

    revalidateUserViews();
    return { ok: true, message: "Жолооч устгагдлаа." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Дэлгүүрийг бүрмөсөн устгах. */
export async function deleteShopAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await assertAdmin();

    const parsed = deleteEntitySchema.safeParse({ id: formData.get("id") });
    if (!parsed.success) return { ok: false, error: "Буруу утга илгээгдлээ." };

    await deleteShop(parsed.data.id, session.user.id);

    revalidateUserViews();
    revalidatePath("/admin/products");
    return { ok: true, message: "Дэлгүүр устгагдлаа." };
  } catch (error) {
    return toActionError(error);
  }
}
