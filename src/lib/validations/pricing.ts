import { z } from "zod";
import "./locale";

const feeSchema = z.coerce
  .number({ message: "Дүнг тоогоор оруулна уу." })
  .int("Дүн бүхэл тоо байна.")
  .min(0, "Дүн сөрөг байж болохгүй.")
  .max(1_000_000, "Дүн хэт их байна.");

export const pricingBaseSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Дүрмийн нэрийг оруулна уу.")
      .max(100, "Нэр хэт урт байна."),
    scope: z.enum(["DEFAULT", "DISTRICT", "SHOP"]),
    district: z.string().trim().max(100).optional().or(z.literal("")),
    shopId: z.string().trim().max(50).optional().or(z.literal("")),
    baseFee: feeSchema,
    driverFee: feeSchema,
    priority: z.coerce
      .number({ message: "Эрэмбийг тоогоор оруулна уу." })
      .int()
      .min(0)
      .max(1000),
  })
  // Жолоочийн хувь хүргэлтийн үнээс хэтэрвэл компани алдагдалтай ажиллана
  .refine((data) => data.driverFee <= data.baseFee, {
    message: "Жолоочийн хувь хүргэлтийн үнээс их байж болохгүй.",
    path: ["driverFee"],
  })
  .refine((data) => data.scope !== "DISTRICT" || Boolean(data.district), {
    message: "Дүүргийн дүрэмд дүүрэг заавал сонгоно.",
    path: ["district"],
  })
  .refine((data) => data.scope !== "SHOP" || Boolean(data.shopId), {
    message: "Дэлгүүрийн дүрэмд дэлгүүр заавал сонгоно.",
    path: ["shopId"],
  });

export const pricingCreateSchema = pricingBaseSchema;

export const pricingUpdateSchema = z.intersection(
  pricingBaseSchema,
  z.object({ id: z.string().min(1) }),
);

export const pricingToggleSchema = z.object({
  id: z.string().min(1),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export type PricingCreateInput = z.infer<typeof pricingCreateSchema>;
export type PricingUpdateInput = z.infer<typeof pricingUpdateSchema>;
