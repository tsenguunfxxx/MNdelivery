import { z } from "zod";
import "./locale";

/** Мөнгөн дүн — бүхэл тоо (₮). "250000" эсвэл "250,000" хоёуланг хүлээж авна. */
const priceSchema = z.coerce
  .number({ message: "Үнийг тоогоор оруулна уу." })
  .int("Үнэ бүхэл тоо байна.")
  .min(1, "Үнэ 0-ээс их байх ёстой.")
  .max(1_000_000_000, "Үнэ хэт их байна.");

const stockSchema = z.coerce
  .number({ message: "Үлдэгдлийг тоогоор оруулна уу." })
  .int("Үлдэгдэл бүхэл тоо байна.")
  .min(0, "Үлдэгдэл 0-ээс бага байж болохгүй.")
  .max(1_000_000, "Үлдэгдэл хэт их байна.");

const productBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Барааны нэр хамгийн багадаа 2 тэмдэгт байна.")
    .max(150, "Барааны нэр хэт урт байна."),
  sku: z
    .string()
    .trim()
    .min(1, "SKU код оруулна уу.")
    .max(50, "SKU код хэт урт байна.")
    .regex(
      /^[A-Za-z0-9._-]+$/,
      "SKU кодод зөвхөн үсэг, тоо, - . _ ашиглана.",
    ),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  price: priceSchema,
  lowStockThreshold: z.coerce
    .number({ message: "Босго утгыг тоогоор оруулна уу." })
    .int()
    .min(0, "Босго 0-ээс бага байж болохгүй.")
    .max(10_000)
    .default(5),
  imageUrl: z
    .string()
    .trim()
    .url("Зургийн хаяг буруу байна.")
    .optional()
    .or(z.literal("")),
});

/** Шинэ бараа — эхний үлдэгдлийг мөн хамт оруулна. */
export const productCreateSchema = productBaseSchema.extend({
  stock: stockSchema,
});

/**
 * Бараа засах — үлдэгдэл ЭНД БАЙХГҮЙ.
 * Үлдэгдлийг зөвхөн "Үлдэгдэл" хэсгээс, шалтгаан бүхий бүртгэлтэйгээр өөрчилнө.
 */
export const productUpdateSchema = productBaseSchema.extend({
  id: z.string().min(1),
});

export const productStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

/** Үлдэгдэл өөрчлөх горим */
export const STOCK_ADJUST_MODES = ["INCREASE", "DECREASE", "SET"] as const;
export type StockAdjustMode = (typeof STOCK_ADJUST_MODES)[number];

export const stockAdjustSchema = z.object({
  productId: z.string().min(1),
  mode: z.enum(STOCK_ADJUST_MODES),
  quantity: z.coerce
    .number({ message: "Тоо ширхэгийг оруулна уу." })
    .int("Тоо ширхэг бүхэл тоо байна.")
    .min(0, "Тоо ширхэг сөрөг байж болохгүй.")
    .max(1_000_000, "Тоо ширхэг хэт их байна."),
  reason: z.string().trim().max(200).optional().or(z.literal("")),
});

export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type StockAdjustInput = z.infer<typeof stockAdjustSchema>;
