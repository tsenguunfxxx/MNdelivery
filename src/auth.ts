import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/auth.config";
import { verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/prisma/client";
import { writeAuditLog } from "@/lib/services/audit";
import { loginSchema } from "@/lib/validations/auth";

/** Timing attack-аас хамгаалахад ашиглах хүчинтэй форматтай хуурамч hash. */
const DUMMY_PASSWORD_HASH =
  "$2b$12$YQu2XgsMEyo4v5lslMmnpene5KJpyoBxso18IxIUpbBGSzFdloDbK";

/**
 * Auth.js v5 — Credentials (имэйл + нууц үг), JWT session.
 *
 * ЖИЧ: `authorize` нь ЗӨВХӨН сервер дээр ажиллана. Буцаах утганд
 * passwordHash зэрэг нууц талбар ОРУУЛАХГҮЙ.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Имэйл", type: "email" },
        password: { label: "Нууц үг", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;

        const user = await prisma.user.findUnique({
          where: { email: email.toLowerCase() },
          select: {
            id: true,
            name: true,
            email: true,
            passwordHash: true,
            role: true,
            status: true,
            shopId: true,
            shop: { select: { status: true } },
            driver: { select: { id: true, status: true } },
          },
        });

        // Хэрэглэгч олдоогүй ч ижил хугацаа зарцуулна — ингэснээр хариу ирэх
        // хугацаагаар нь тухайн имэйл бүртгэлтэй эсэхийг таамаглах боломжгүй.
        if (!user) {
          await verifyPassword(password, DUMMY_PASSWORD_HASH);
          return null;
        }

        const isValid = await verifyPassword(password, user.passwordHash);
        if (!isValid) return null;

        // Идэвхгүй бүртгэл нэвтрэхгүй
        if (user.status !== "ACTIVE") return null;
        if (user.role === "SHOP" && user.shop?.status !== "ACTIVE") return null;
        if (user.role === "DRIVER" && user.driver?.status === "INACTIVE") {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: user.status,
          shopId: user.shopId,
          driverId: user.driver?.id ?? null,
        };
      },
    }),
  ],
  events: {
    async signIn({ user }) {
      if (!user.id) return;

      await prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });

      await writeAuditLog({
        userId: user.id,
        action: "LOGIN",
        entityType: "User",
        entityId: user.id,
        metadata: { role: user.role },
      });
    },
  },
});
