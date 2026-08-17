import type { z } from "zod";

/**
 * Server Action-ы буцаах ерөнхий төлөв.
 * `useActionState`-тэй хамт ашиглана.
 */
export type FormState = {
  ok?: boolean;
  /** Ерөнхий алдааны мэдэгдэл (монголоор) */
  error?: string;
  /** Талбар тус бүрийн алдаа */
  fieldErrors?: Record<string, string>;
  /** Амжилттай үед харуулах мэдэгдэл */
  message?: string;
};

export const INITIAL_FORM_STATE: FormState = {};

/** Zod-ийн алдааг талбар → мессеж болгон хөрвүүлнэ. */
export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};

  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }

  return fieldErrors;
}

const GENERIC_ERROR = "Алдаа гарлаа. Дахин оролдоно уу.";

/**
 * Дотоод (техникийн) алдааг таних тэмдгүүд.
 *
 * Эдгээр нь Prisma / Node / сүлжээний алдаа бөгөөд тэдгээрийн текстэд
 * хүснэгтийн нэр, холболтын мэдээлэл, файлын зам зэрэг задруулж болохгүй
 * зүйл агуулагддаг. Хэрэглэгчид ерөнхий мессеж л харуулна.
 */
const INTERNAL_ERROR_PATTERNS = [
  "prisma",
  "transaction api error",
  "connection",
  "econnrefused",
  "etimedout",
  "timeout",
  "database",
  "postgres",
  "ssl",
  "fetch failed",
  "socket",
  "invalid `",
];

function isInternalError(error: Error): boolean {
  // Prisma-гийн алдааны классууд: PrismaClientKnownRequestError гэх мэт
  if (error.name.startsWith("Prisma")) return true;

  const message = error.message.toLowerCase();
  return INTERNAL_ERROR_PATTERNS.some((pattern) => message.includes(pattern));
}

/**
 * Server action доторх алдааг хэрэглэгчид харуулах мессеж болгоно.
 *
 * Санаатай шидсэн (business rule) алдааны текстийг шууд харуулна —
 * ж: "Барааны үлдэгдэл хүрэлцэхгүй байна."
 *
 * Гэнэтийн техникийн алдааны дэлгэрэнгүйг client руу ГАРГАХГҮЙ, зөвхөн
 * серверийн log-д үлдээнэ.
 */
export function toActionError(error: unknown): FormState {
  if (!(error instanceof Error) || !error.message) {
    return { ok: false, error: GENERIC_ERROR };
  }

  if (isInternalError(error)) {
    // Хөгжүүлэгчид зориулж серверийн log-д бүтнээр нь үлдээнэ
    console.error("[server action] дотоод алдаа:", error);
    return { ok: false, error: GENERIC_ERROR };
  }

  return { ok: false, error: error.message };
}
