"use server";

import { revalidatePath } from "next/cache";
import { assertShop } from "@/lib/auth/guards";
import { adjustStock } from "@/lib/services/product";
import { formatNumber } from "@/lib/utils/format";
import {
  type FormState,
  toActionError,
  toFieldErrors,
} from "@/lib/utils/form";
import { stockAdjustSchema } from "@/lib/validations/product";

/** Барааны үлдэгдэл нэмэх / хасах / тохируулах. */
export async function adjustStockAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { session, shopId } = await assertShop();

    const parsed = stockAdjustSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    const { stock } = await adjustStock(parsed.data, shopId, session.user.id);

    revalidatePath("/shop/inventory");
    revalidatePath("/shop/products");
    revalidatePath("/shop/dashboard");

    return {
      ok: true,
      message: `Үлдэгдэл шинэчлэгдлээ. Одоогийн үлдэгдэл: ${formatNumber(stock)} ш`,
    };
  } catch (error) {
    return toActionError(error);
  }
}
