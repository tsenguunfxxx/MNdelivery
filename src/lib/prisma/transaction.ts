/**
 * Transaction-ы нийтлэг тохиргоо.
 *
 * Neon нь сүлжээгээр (serverless Postgres) холбогддог тул Prisma-гийн
 * анхны утга (maxWait 2 сек, timeout 5 сек) хэт богино байдаг:
 * ачаалалтай үед "Unable to start a transaction in the given time"
 * алдаа өгдөг. Тиймээс БҮХ interactive transaction энэ утгыг ашиглана.
 *
 *   maxWait — pool-оос холболт хүлээх дээд хугацаа
 *   timeout — transaction өөрөө ажиллах дээд хугацаа
 */
export const TRANSACTION_OPTIONS = {
  timeout: 20_000,
  maxWait: 10_000,
} as const;
