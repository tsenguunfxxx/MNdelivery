"use server";

import { revalidatePath } from "next/cache";
import { assertShop } from "@/lib/auth/guards";
import {
  createProduct,
  setProductStatus,
  updateProduct,
} from "@/lib/services/product";
import { uploadImage } from "@/lib/services/upload";
import {
  type FormState,
  toActionError,
  toFieldErrors,
} from "@/lib/utils/form";
import {
  productCreateSchema,
  productStatusSchema,
  productUpdateSchema,
} from "@/lib/validations/product";

/** Шинэ бараа бүртгэх. */
export async function createProductAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    // shopId нь ЗӨВХӨН session-оос. Client-ээс ирсэн shopId-д итгэхгүй.
    const { session, shopId } = await assertShop();

    const parsed = productCreateSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await createProduct(parsed.data, shopId, session.user.id);

    revalidatePath("/shop/products");
    revalidatePath("/shop/inventory");
    revalidatePath("/shop/dashboard");
    return { ok: true, message: "Бараа амжилттай бүртгэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Барааны мэдээлэл засах (үлдэгдлээс бусад). */
export async function updateProductAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, shopId } = await assertShop();

    const parsed = productUpdateSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await updateProduct(parsed.data, shopId, session.user.id);

    revalidatePath("/shop/products");
    revalidatePath("/shop/inventory");
    return { ok: true, message: "Барааны мэдээлэл шинэчлэгдлээ." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Барааг идэвхжүүлэх / идэвхгүй болгох. */
export async function setProductStatusAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, shopId } = await assertShop();

    const parsed = productStatusSchema.safeParse({
      id: formData.get("id"),
      status: formData.get("status"),
    });

    if (!parsed.success) {
      return { ok: false, error: "Буруу утга илгээгдлээ." };
    }

    await setProductStatus(
      parsed.data.id,
      parsed.data.status,
      shopId,
      session.user.id,
    );

    revalidatePath("/shop/products");
    revalidatePath("/shop/dashboard");
    return {
      ok: true,
      message:
        parsed.data.status === "ACTIVE"
          ? "Бараа идэвхжлээ."
          : "Бараа идэвхгүй боллоо.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

/**
 * Барааны зураг байршуулах.
 *
 * Зургийг ШУУД хадгалахгүй, зөвхөн Cloudinary дээрх хаягийг буцаана —
 * хэрэглэгч формоо хадгалах үедээ л бараанд холбогдоно. Ингэснээр
 * "зураг сонгосон ч формоо цуцалсан" тохиолдолд бараа өөрчлөгдөхгүй.
 */
export async function uploadProductImageAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    // Зөвхөн дэлгүүрийн хэрэглэгч зураг байршуулна
    await assertShop();

    const file = formData.get("image");

    if (!(file instanceof File)) {
      return { ok: false, error: "Зураг сонгоно уу." };
    }

    const uploaded = await uploadImage(file, "product");

    // Хаягийг `message`-ээр буцааж, client талд hidden талбарт суулгана
    return { ok: true, message: uploaded.url };
  } catch (error) {
    return toActionError(error);
  }
}
