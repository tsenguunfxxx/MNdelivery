"use server";

import { revalidatePath } from "next/cache";
import { assertShop } from "@/lib/auth/guards";
import { cancelOrder, createOrder } from "@/lib/services/order";
import { formatOrderNumber } from "@/lib/utils/format";
import {
  type FormState,
  toActionError,
  toFieldErrors,
} from "@/lib/utils/form";
import { orderCancelSchema, orderCreateSchema } from "@/lib/validations/order";

export type CreateOrderState = FormState & {
  /** Амжилттай үед үүссэн захиалгын ID (client дээр redirect хийхэд) */
  orderId?: string;
};

/** Шинэ захиалга үүсгэх. */
export async function createOrderAction(
  _prevState: CreateOrderState,
  formData: FormData,
): Promise<CreateOrderState> {
  try {
    const { session, shopId } = await assertShop();

    // Барааны жагсаалт JSON хэлбэрээр ирнэ
    let items: unknown = [];
    const rawItems = formData.get("items");

    if (typeof rawItems === "string" && rawItems.length > 0) {
      try {
        items = JSON.parse(rawItems);
      } catch {
        return { ok: false, error: "Барааны мэдээлэл буруу байна." };
      }
    }

    const parsed = orderCreateSchema.safeParse({
      ...Object.fromEntries(formData.entries()),
      items,
    });

    if (!parsed.success) {
      const fieldErrors = toFieldErrors(parsed.error);
      return {
        ok: false,
        fieldErrors,
        // Барааны алдааг доод талд тусад нь харуулна
        error: fieldErrors.items,
      };
    }

    const order = await createOrder(parsed.data, shopId, session.user.id);

    revalidatePath("/shop/orders");
    revalidatePath("/shop/products");
    revalidatePath("/shop/inventory");
    revalidatePath("/shop/dashboard");
    revalidatePath("/shop/customers");

    return {
      ok: true,
      orderId: order.id,
      message: `${formatOrderNumber(order.orderNumber)} захиалга үүслээ.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}

/** Захиалга цуцлах — үлдэгдэл буцаана. */
export async function cancelOrderAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, shopId } = await assertShop();

    const parsed = orderCancelSchema.safeParse({
      orderId: formData.get("orderId"),
      reason: formData.get("reason"),
    });

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await cancelOrder(
      parsed.data.orderId,
      parsed.data.reason,
      shopId,
      session.user.id,
    );

    revalidatePath("/shop/orders");
    revalidatePath(`/shop/orders/${parsed.data.orderId}`);
    revalidatePath("/shop/dashboard");
    revalidatePath("/shop/inventory");

    return { ok: true, message: "Захиалга цуцлагдаж, үлдэгдэл буцаагдлаа." };
  } catch (error) {
    return toActionError(error);
  }
}
