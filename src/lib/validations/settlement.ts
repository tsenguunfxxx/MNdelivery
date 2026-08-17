import { z } from "zod";
import "./locale";

/**
 * Тооцоо тэмдэглэх (жолооч / дэлгүүр).
 *
 * ЖИЧ: Хүргэлтийн тоо, авах ёстой дүн зэрэг тооцооны утгыг client-ээс
 * ХҮЛЭЭЖ АВАХГҮЙ — сервер өөрөө DB-ээс бодно. Эндээс зөвхөн бодитоор
 * тушаасан/шилжүүлсэн дүн болон тэмдэглэл ирнэ.
 */

const periodSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}$/, "Он/сарыг сонгоно уу.");

const amountSchema = z.coerce
  .number({ message: "Дүнг тоогоор оруулна уу." })
  .int("Дүн бүхэл тоо байна.")
  .min(-1_000_000_000, "Дүн хэт бага байна.")
  .max(1_000_000_000, "Дүн хэт их байна.");

export const driverSettleSchema = z.object({
  driverId: z.string().min(1, "Жолооч сонгоно уу."),
  month: periodSchema,
  paidAmount: amountSchema,
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

export const driverSettlementRevertSchema = z.object({
  driverId: z.string().min(1),
  month: periodSchema,
});

export const shopSettleSchema = z.object({
  shopId: z.string().min(1, "Дэлгүүр сонгоно уу."),
  month: periodSchema,
  paidAmount: amountSchema,
  reference: z.string().trim().max(100).optional().or(z.literal("")),
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

export const shopSettlementRevertSchema = z.object({
  shopId: z.string().min(1),
  month: periodSchema,
});
