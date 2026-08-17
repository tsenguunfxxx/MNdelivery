import type { NextAuthConfig } from "next-auth";

/**
 * Хөнгөн (DB-гүй) Auth.js тохиргоо.
 *
 * Энэ файлыг `src/proxy.ts` ашигладаг тул Prisma, bcrypt зэрэг хүнд зүйл
 * ЭНД ОРУУЛАХГҮЙ. Credentials provider нь `src/auth.ts` дотор нэмэгдэнэ.
 */
export const authConfig = {
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // 8 цаг
    updateAge: 60 * 60, // 1 цаг тутам сунгана
  },
  trustHost: true,
  callbacks: {
    /** Login үед хэрэглэгчийн role/scope-ыг token дотор хийнэ. */
    jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id ?? "";
        token.role = user.role;
        token.status = user.status;
        token.shopId = user.shopId;
        token.driverId = user.driverId;
      }

      // Профайл шинэчлэхэд нэрийг session-д тусгана
      if (trigger === "update" && session?.user?.name) {
        token.name = session.user.name as string;
      }

      return token;
    },

    /** Token → session.user. Нууц талбар (passwordHash гэх мэт) хэзээ ч энд орохгүй. */
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      session.user.status = token.status;
      session.user.shopId = token.shopId;
      session.user.driverId = token.driverId;
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
