import { z } from "zod";
import "./locale";
import { passwordSchema, phoneSchema } from "./auth";

/** Админ хэрэглэгчийн мэдээллийг засах. */
export const userUpdateSchema = z.object({
  id: z.string().min(1),
  name: z
    .string()
    .trim()
    .min(2, "Нэр хамгийн багадаа 2 тэмдэгт байна.")
    .max(100, "Нэр хэт урт байна."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Имэйл хаяг буруу байна."),
  phone: phoneSchema.optional().or(z.literal("")),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

/**
 * Админ хэрэглэгчийн нууц үгийг шинэчлэх.
 * Хуучин нууц үгийг шаардахгүй — админы эрх өөрөө хангалттай.
 */
export const userPasswordResetSchema = z.object({
  id: z.string().min(1),
  newPassword: passwordSchema,
});

export type UserPasswordResetInput = z.infer<typeof userPasswordResetSchema>;

/** Устгах баталгаажуулалт. */
export const deleteEntitySchema = z.object({
  id: z.string().min(1),
});

/**
 * Хэрэглэгч ӨӨРИЙН профайлаа засах.
 * `id` БАЙХГҮЙ — session-ээс авна. `status`/`role` бас байхгүй.
 */
export const profileUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Нэр хамгийн багадаа 2 тэмдэгт байна.")
    .max(100, "Нэр хэт урт байна."),
  email: z.string().trim().toLowerCase().email("Имэйл хаяг буруу байна."),
  phone: phoneSchema.optional().or(z.literal("")),
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
