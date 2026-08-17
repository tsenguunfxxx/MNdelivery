"use server";

import { headers } from "next/headers";
import { checkRateLimit, formatRetryAfter } from "@/lib/auth/rate-limit";
import { registerShop } from "@/lib/services/shop";
import { type FormState, toActionError, toFieldErrors } from "@/lib/utils/form";
import { shopRegisterSchema } from "@/lib/validations/shop";

/**
 * Дэлгүүр өөрөө бүртгүүлэх (НЭЭЛТТЭЙ action — нэвтрэх шаардлагагүй).
 *
 * Нээлттэй тул хоёр зүйлийг тусгайлан анхаарав:
 *   1. IP-ээр хязгаарлана — автомат хэрэгслээр олон бүртгэл үүсгэхээс сэргийлнэ
 *   2. `status` нь сервер талд ҮРГЭЛЖ `PENDING` (`registerShop` дотор)
 */
export async function registerShopAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const requestHeaders = await headers();
    const ip =
      requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      requestHeaders.get("x-real-ip") ??
      "unknown";

    const limit = checkRateLimit(`register:ip:${ip}`);

    if (!limit.allowed) {
      return {
        ok: false,
        error: `Хэт олон хүсэлт илгээлээ. ${formatRetryAfter(limit.retryAfterSeconds)} дараа дахин оролдоно уу.`,
      };
    }

    const parsed = shopRegisterSchema.safeParse(
      Object.fromEntries(formData.entries()),
    );

    if (!parsed.success) {
      return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
    }

    await registerShop(parsed.data);

    return {
      ok: true,
      message:
        "Хүсэлт амжилттай илгээгдлээ. Админ баталгаажуулсны дараа нэвтрэх боломжтой болно.",
    };
  } catch (error) {
    return toActionError(error);
  }
}
