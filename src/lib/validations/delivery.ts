import { z } from "zod";
import "./locale";

export const assignDriverSchema = z.object({
  orderId: z.string().min(1),
  driverId: z.string().min(1, "Жолооч сонгоно уу."),
});

export const deliveryIdSchema = z.object({
  deliveryId: z.string().min(1),
});

export const pickupItemSchema = z.object({
  deliveryId: z.string().min(1),
  itemId: z.string().min(1),
  pickedUp: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export const deliveryFailSchema = z.object({
  deliveryId: z.string().min(1),
  reason: z
    .string()
    .trim()
    .min(3, "Амжилтгүй болсон шалтгаанаа бичнэ үү.")
    .max(300),
});

export const driverStatusSelfSchema = z.object({
  status: z.enum(["AVAILABLE", "BUSY", "OFFLINE"], {
    message: "Төлөв буруу байна.",
  }),
});
