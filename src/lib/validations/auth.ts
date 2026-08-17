import { z } from "zod";
import "./locale";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Имэйл хаягаа оруулна уу.")
    .email("Имэйл хаяг буруу байна."),
  password: z.string().min(1, "Нууц үгээ оруулна уу."),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** Нууц үгийн шаардлага — bcrypt 72 байтаас урт нууц үгийг таслах тул дээд хязгаартай. */
export const passwordSchema = z
  .string()
  .min(8, "Нууц үг хамгийн багадаа 8 тэмдэгт байна.")
  .max(72, "Нууц үг хэт урт байна.");

/** Хэрэглэгч өөрийн нууц үгээ солих. */
export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Одоогийн нууц үгээ оруулна уу."),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Нууц үгээ давтан оруулна уу."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Нууц үг тохирохгүй байна.",
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ["newPassword"],
    message: "Шинэ нууц үг өмнөхөөсөө өөр байх ёстой.",
  });

export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;

/** Монгол утасны дугаар: 8 орон, 5/6/7/8/9-өөр эхэлнэ */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^[5-9]\d{7}$/, "Утасны дугаар буруу байна.");
