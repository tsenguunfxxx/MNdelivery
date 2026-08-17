"use server";

import { revalidatePath } from "next/cache";
import { requireAuth } from "@/lib/auth/guards";
import {
  changeOwnPassword,
  updateOwnAvatar,
  updateOwnProfile,
} from "@/lib/services/account";
import { uploadImage } from "@/lib/services/upload";
import { type FormState, toActionError, toFieldErrors } from "@/lib/utils/form";
import { passwordChangeSchema } from "@/lib/validations/auth";
import { profileUpdateSchema } from "@/lib/validations/user";

/**
 * Өөрийн профайлын үйлдлүүд — БҮХ role-д нийтлэг.
 *
 * Хэрэглэгчийн ID нь бүх тохиолдолд session-ээс ирдэг тул нэмэлт role
 * шалгалт шаардлагагүй: хэн ч зөвхөн ӨӨРИЙНХӨӨ бүртгэлийг өөрчилнө.
 */

/** Профайлын өөрчлөлт бүх самбарт (толгойн нэр, аватар) тусна. */
function revalidateProfileViews() {
  revalidatePath("/", "layout");
}

/** Нэр, имэйл, утас засах. */
export async function updateProfileAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await requireAuth();

    const parsed = profileUpdateSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await updateOwnProfile(session.user.id, parsed.data);

    revalidateProfileViews();
    return { ok: true, message: "Мэдээлэл амжилттай хадгалагдлаа." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Профайлын зураг байршуулах. */
export async function uploadAvatarAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await requireAuth();

    const file = formData.get("avatar");

    if (!(file instanceof File)) {
      return { ok: false, error: "Зураг сонгоно уу." };
    }

    // Төрөл, хэмжээний шалгалт `uploadImage` дотор сервер талд хийгдэнэ
    const uploaded = await uploadImage(file, "avatar");

    await updateOwnAvatar(session.user.id, uploaded.url);

    revalidateProfileViews();
    return { ok: true, message: "Профайлын зураг шинэчлэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Өөрийн нууц үгээ солих. */
export async function changeOwnPasswordAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const session = await requireAuth();

    const parsed = passwordChangeSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await changeOwnPassword(session.user.id, parsed.data);

    return { ok: true, message: "Нууц үг амжилттай солигдлоо." };
  } catch (error) {
    return toActionError(error);
  }
}
