import { z } from "zod";
import "./locale";
import { phoneSchema } from "./auth";

const driverBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Жолоочийн нэрийг оруулна уу.")
    .max(100, "Нэр хэт урт байна."),
  phone: phoneSchema,
  vehicleType: z.enum(["MOTORCYCLE", "CAR", "VAN", "TRUCK", "BICYCLE"]),
  vehicleNumber: z
    .string()
    .trim()
    .max(20, "Улсын дугаар хэт урт байна.")
    .optional()
    .or(z.literal("")),
});

/** Шинэ жолооч — жолоочийн мэдээлэл + DRIVER нэвтрэх эрх */
export const driverCreateSchema = driverBaseSchema.extend({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Нэвтрэх имэйл буруу байна."),
  password: z
    .string()
    .min(8, "Нууц үг хамгийн багадаа 8 тэмдэгт байна.")
    .max(72, "Нууц үг хэт урт байна."),
});

export const driverUpdateSchema = driverBaseSchema.extend({
  id: z.string().min(1),
});

export const driverStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["AVAILABLE", "BUSY", "OFFLINE", "INACTIVE"]),
});

export type DriverCreateInput = z.infer<typeof driverCreateSchema>;
export type DriverUpdateInput = z.infer<typeof driverUpdateSchema>;
