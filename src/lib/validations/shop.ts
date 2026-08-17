import { z } from "zod";
import "./locale";
import { passwordSchema, phoneSchema } from "./auth";

/** Дэлгүүрийн үндсэн мэдээлэл (нэмэх/засах хоёуланд нийтлэг) */
const shopBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Дэлгүүрийн нэр хамгийн багадаа 2 тэмдэгт байна.")
    .max(100, "Дэлгүүрийн нэр хэт урт байна."),
  phone: phoneSchema,
  email: z
    .string()
    .trim()
    .email("Имэйл хаяг буруу байна.")
    .optional()
    .or(z.literal("")),
  address: z.string().trim().max(255).optional().or(z.literal("")),
  logoUrl: z
    .string()
    .trim()
    .url("Логоны хаяг буруу байна.")
    .optional()
    .or(z.literal("")),
});

/**
 * Шинэ дэлгүүр — дэлгүүрийн мэдээлэл + түүнийг удирдах SHOP хэрэглэгч.
 * Дэлгүүр үүсэхэд заавал нэг нэвтрэх эрх үүснэ, эс бөгөөс дэлгүүр орж чадахгүй.
 */
export const shopCreateSchema = shopBaseSchema.extend({
  ownerName: z
    .string()
    .trim()
    .min(2, "Хариуцагчийн нэрийг оруулна уу.")
    .max(100),
  ownerEmail: z
    .string()
    .trim()
    .toLowerCase()
    .email("Нэвтрэх имэйл буруу байна."),
  ownerPassword: z
    .string()
    .min(8, "Нууц үг хамгийн багадаа 8 тэмдэгт байна.")
    .max(72, "Нууц үг хэт урт байна."),
});

export const shopUpdateSchema = shopBaseSchema.extend({
  id: z.string().min(1),
});

/**
 * Дэлгүүр өөрийн мэдээллээ засах.
 * `id` БАЙХГҮЙ — дэлгүүрийн ID нь session-ээс ирнэ, эс бөгөөс хэрэглэгч
 * өөр дэлгүүрийн ID илгээж засаж чадах болно.
 */
export const shopProfileSchema = shopBaseSchema;

export type ShopProfileInput = z.infer<typeof shopProfileSchema>;

export const shopStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

/**
 * Дэлгүүр ӨӨРӨӨ бүртгүүлэх (нээлттэй хуудас).
 *
 * `status`-ыг энд огт хүлээж авахгүй — бүртгүүлсэн дэлгүүр ЗААВАЛ `PENDING`
 * төлөвтэй үүсч, зөвхөн админ баталгаажуулснаар идэвхжинэ.
 */
export const shopRegisterSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Дэлгүүрийн нэр хамгийн багадаа 2 тэмдэгт байна.")
      .max(100, "Дэлгүүрийн нэр хэт урт байна."),
    phone: phoneSchema,
    address: z.string().trim().max(255).optional().or(z.literal("")),
    ownerName: z
      .string()
      .trim()
      .min(2, "Хариуцагчийн нэрийг оруулна уу.")
      .max(100),
    ownerEmail: z
      .string()
      .trim()
      .toLowerCase()
      .email("Нэвтрэх имэйл буруу байна."),
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Нууц үгээ давтан оруулна уу."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Нууц үг тохирохгүй байна.",
  });

export type ShopRegisterInput = z.infer<typeof shopRegisterSchema>;

/** Админ хүсэлтийг шийдвэрлэх. */
export const shopDecisionSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["APPROVE", "REJECT"]),
  reason: z.string().trim().max(255).optional().or(z.literal("")),
});

export type ShopCreateInput = z.infer<typeof shopCreateSchema>;
export type ShopUpdateInput = z.infer<typeof shopUpdateSchema>;
