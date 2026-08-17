import "server-only";

/**
 * Нэвтрэх оролдлогын хязгаарлалт (brute-force халдлагаас хамгаалах).
 *
 * ХЯЗГААРЛАЛТ: энэ нь процессын санах ойд хадгалагдана. Нэг instance
 * (Vercel-ийн нэг сервер, эсвэл нэг Node процесс) дээр найдвартай ажиллана.
 * Хэд хэдэн instance зэрэг ажиллуулах үед нийтлэг санах ой (Redis / Upstash)
 * руу шилжүүлэх шаардлагатай — тэр үед зөвхөн энэ файлын дотоод хэрэгжилтийг
 * солиход хангалттай байхаар interface-ийг энгийн байлгав.
 */

const WINDOW_MS = 15 * 60 * 1000; // 15 минут
const MAX_ATTEMPTS = 8;
/** Санах ой хязгааргүй өсөхөөс сэргийлнэ */
const MAX_ENTRIES = 10_000;

type Attempt = {
  count: number;
  /** Цонх хэзээ дуусах (epoch ms) */
  expiresAt: number;
};

const attempts = new Map<string, Attempt>();

/** Хугацаа нь дууссан бичлэгүүдийг цэвэрлэнэ. */
function sweep(now: number): void {
  for (const [key, attempt] of attempts) {
    if (attempt.expiresAt <= now) attempts.delete(key);
  }
}

export type RateLimitResult = {
  allowed: boolean;
  /** Дахин оролдох хүртэл үлдсэн секунд (хориглогдсон үед) */
  retryAfterSeconds: number;
  remaining: number;
};

/**
 * Түлхүүр (ж: "login:hello@example.com") бүрээр оролдлогыг тоолно.
 * Оролдлого бүрд дуудагдана — амжилттай нэвтэрсэн бол `resetRateLimit`.
 */
export function checkRateLimit(key: string): RateLimitResult {
  const now = Date.now();

  if (attempts.size > MAX_ENTRIES) sweep(now);

  const existing = attempts.get(key);

  if (!existing || existing.expiresAt <= now) {
    attempts.set(key, { count: 1, expiresAt: now + WINDOW_MS });
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: MAX_ATTEMPTS - 1,
    };
  }

  existing.count += 1;

  if (existing.count > MAX_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((existing.expiresAt - now) / 1000),
      remaining: 0,
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: MAX_ATTEMPTS - existing.count,
  };
}

/** Амжилттай нэвтэрсний дараа тоолуурыг цэвэрлэнэ. */
export function resetRateLimit(key: string): void {
  attempts.delete(key);
}

/** Үлдсэн хугацааг хүнд ойлгомжтой болгоно. */
export function formatRetryAfter(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  return minutes > 1 ? `${minutes} минутын` : "1 минутын";
}
