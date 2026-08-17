import { z } from "zod";
import "./locale";

/** Төлбөрийн төрөл — жолооч болон админ хоёулаа сонгоно */
export const paymentMethodSchema = z.enum(
  ["CASH", "QPAY", "BANK_TRANSFER", "PREPAID"],
  { message: "Төлбөрийн төрлөө сонгоно уу." },
);

/**
 * Төлбөр баталгаажуулах.
 *
 * `method` нь захиалга үүсэх үед мэдэгддэггүй тул ЭНД заавал өгөгдөнө.
 * `receivedAmount` нь зөвхөн бэлэн мөнгөний үед шаардлагатай — бусад тохиолдолд
 * захиалгын дүнг бүтнээр нь төлсөн гэж үзнэ. Дүнгийн эцсийн шалгалт сервер талд.
 */
export const paymentConfirmSchema = z.object({
  deliveryId: z.string().min(1),
  method: paymentMethodSchema,
  receivedAmount: z.coerce
    .number({ message: "Хүлээн авсан дүнг тоогоор оруулна уу." })
    .int("Дүн бүхэл тоо байна.")
    .min(0, "Дүн сөрөг байж болохгүй.")
    .max(1_000_000_000, "Дүн хэт их байна.")
    .optional(),
  reference: z.string().trim().max(100).optional().or(z.literal("")),
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

/** Админ талаас захиалгын дугаараар баталгаажуулах (банкны шилжүүлэг гэх мэт) */
export const adminPaymentConfirmSchema = z.object({
  orderId: z.string().min(1),
  method: paymentMethodSchema,
  receivedAmount: z.coerce
    .number({ message: "Хүлээн авсан дүнг тоогоор оруулна уу." })
    .int()
    .min(0)
    .max(1_000_000_000)
    .optional(),
  reference: z.string().trim().max(100).optional().or(z.literal("")),
  note: z.string().trim().max(300).optional().or(z.literal("")),
});

export type PaymentConfirmInput = z.infer<typeof paymentConfirmSchema>;
