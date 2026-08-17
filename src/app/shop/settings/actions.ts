"use server";

import { revalidatePath } from "next/cache";
import { assertShop } from "@/lib/auth/guards";
import { updateShopLogo, updateShopProfile } from "@/lib/services/shop";
import { uploadImage } from "@/lib/services/upload";
import { type FormState, toActionError, toFieldErrors } from "@/lib/utils/form";
import { shopProfileSchema } from "@/lib/validations/shop";

/** Дэлгүүрийн үндсэн мэдээлэл засах. */
export async function updateShopProfileAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    // shopId нь ЗӨВХӨН session-ээс. Формоос ирсэн ID-д итгэхгүй.
    const { session, shopId } = await assertShop();

    const parsed = shopProfileSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await updateShopProfile(shopId, parsed.data, session.user.id);

    revalidatePath("/shop/settings");
    revalidatePath("/shop", "layout");
    return { ok: true, message: "Мэдээлэл амжилттай хадгалагдлаа." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Дэлгүүрийн лого байршуулах. */
export async function uploadShopLogoAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, shopId } = await assertShop();

    const file = formData.get("logo");

    if (!(file instanceof File)) {
      return { ok: false, error: "Зураг сонгоно уу." };
    }

    // Төрөл, хэмжээний шалгалт `uploadImage` дотор сервер талд хийгдэнэ
    const uploaded = await uploadImage(file, "shop-logo");

    await updateShopLogo(shopId, uploaded.url, session.user.id);

    revalidatePath("/shop/settings");
    revalidatePath("/shop", "layout");
    return { ok: true, message: "Лого шинэчлэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}
