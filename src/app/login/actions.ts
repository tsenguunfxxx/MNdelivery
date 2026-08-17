"use server";

import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { signIn } from "@/auth";
import {
  checkRateLimit,
  formatRetryAfter,
  resetRateLimit,
} from "@/lib/auth/rate-limit";
import { describeLoginBlock } from "@/lib/services/account";
import { loginSchema } from "@/lib/validations/auth";

export type LoginState = {
  error?: string;
  fieldErrors?: {
    email?: string;
    password?: string;
  };
};

/**
 * Нэвтрэх server action.
 *
 * Амжилттай бол Auth.js өөрөө `redirectTo` хаяг руу шилжүүлнэ
 * (redirect нь Error шиддэг тул try/catch дотор дахин шиднэ).
 */
export async function loginAction(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  // FormData-д талбар байхгүй бол `null` ирдэг — хоосон мөр болгож
  // хөрвүүлснээр "Имэйл хаягаа оруулна уу." гэсэн зөв мессеж гарна
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    return {
      fieldErrors: {
        email: flat.email?.[0],
        password: flat.password?.[0],
      },
    };
  }

  // Нээлттэй чиглүүлэлт (open redirect)-ээс сэргийлж зөвхөн дотоод замыг
  // зөвшөөрнө. "//evil.com" нь мөн "/"-ээр эхэлдэг тул тусад нь шалгав.
  const callbackUrl = formData.get("callbackUrl");
  const redirectTo =
    typeof callbackUrl === "string" &&
    callbackUrl.startsWith("/") &&
    !callbackUrl.startsWith("//")
      ? callbackUrl
      : "/";

  // Brute-force хамгаалалт: имэйл болон IP хоёуланг нь тоолно
  const requestHeaders = await headers();
  const ip =
    requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    requestHeaders.get("x-real-ip") ??
    "unknown";

  const emailKey = `login:email:${parsed.data.email.toLowerCase()}`;
  const ipKey = `login:ip:${ip}`;

  const emailLimit = checkRateLimit(emailKey);
  const ipLimit = checkRateLimit(ipKey);

  if (!emailLimit.allowed || !ipLimit.allowed) {
    const retryAfter = Math.max(
      emailLimit.retryAfterSeconds,
      ipLimit.retryAfterSeconds,
    );
    return {
      error: `Хэт олон удаа буруу оролдлоо. ${formatRetryAfter(retryAfter)} дараа дахин оролдоно уу.`,
    };
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin") {
        // Нууц үг зөв атлаа бүртгэл нь хүлээгдэж буй / идэвхгүй бол
        // яагаад гэдгийг тодорхой хэлнэ (эс бөгөөс хэрэглэгч төөрөлдөнө)
        const reason = await describeLoginBlock(
          parsed.data.email,
          parsed.data.password,
        );

        return { error: reason ?? "Имэйл эсвэл нууц үг буруу байна." };
      }
      return { error: "Нэвтрэх үед алдаа гарлаа. Дахин оролдоно уу." };
    }

    // ЖИЧ: амжилттай нэвтрэлт нь redirect алдаа шидэж энд ирнэ.
    // Тиймээс тоолуурыг ЭНД цэвэрлэнэ — эс бөгөөс хэвийн ажиллаж буй
    // хэрэглэгч 8 удаа нэвтэрсний дараа хоригдох болно.
    resetRateLimit(emailKey);
    resetRateLimit(ipKey);

    // next/navigation-ы redirect алдааг заавал дамжуулна
    throw error;
  }

  return {};
}
