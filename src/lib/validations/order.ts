import { z } from "zod";
import "./locale";
import { isKnownLocation } from "@/lib/utils/locations";
import { phoneSchema } from "./auth";

export const orderItemInputSchema = z.object({
  productId: z.string().min(1),
  quantity: z
    .number({ message: "Тоо ширхэгийг оруулна уу." })
    .int("Тоо ширхэг бүхэл тоо байна.")
    .min(1, "Тоо ширхэг хамгийн багадаа 1 байна.")
    .max(1000, "Тоо ширхэг хэт их байна."),
});

export const orderCreateSchema = z.object({
  // Хэрэглэгч
  customerName: z
    .string()
    .trim()
    .min(2, "Хэрэглэгчийн нэрийг оруулна уу.")
    .max(100),
  customerPhone: phoneSchema,

  // Хаяг
  // Мэдэгдэж буй бүс (УБ-ын дүүрэг эсвэл аймгийн сум) байх ёстой —
  // client-ээс дурын текст ирэхээс сэргийлнэ
  district: z
    .string()
    .trim()
    .min(1, "Хүргэх бүсээ сонгоно уу.")
    .max(100)
    .refine(isKnownLocation, "Хүргэх бүс буруу байна."),
  khoroo: z.string().trim().min(1, "Хороо / баг оруулна уу.").max(50),
  building: z.string().trim().min(1, "Байр оруулна уу.").max(100),
  apartment: z.string().trim().min(1, "Тоот оруулна уу.").max(50),
  additionalInfo: z.string().trim().max(500).optional().or(z.literal("")),

  // Захиалга
  // ЖИЧ: Төлбөрийн төрөл ЭНД байхгүй — жолооч хүргэх үедээ сонгоно
  note: z.string().trim().max(500).optional().or(z.literal("")),
  items: z
    .array(orderItemInputSchema)
    .min(1, "Хамгийн багадаа нэг бараа сонгоно уу.")
    .max(50, "Нэг захиалгад 50-аас олон бараа сонгох боломжгүй."),
});

export type OrderCreateInput = z.infer<typeof orderCreateSchema>;

export const orderCancelSchema = z.object({
  orderId: z.string().min(1),
  reason: z
    .string()
    .trim()
    .min(3, "Цуцлах шалтгаанаа бичнэ үү.")
    .max(300),
});
