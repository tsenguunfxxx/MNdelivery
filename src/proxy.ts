import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";

/**
 * Next.js 16-д `middleware.ts` нь `proxy.ts` болж нэрлэгдсэн.
 *
 * ЭНЭ НЬ ХАМГААЛАЛТЫН ЦОРЫН ГАНЦ ДАВХАРГА БИШ — зөвхөн хурдан (optimistic)
 * шилжүүлэлт хийнэ. Бодит эрхийн шалгалт layout болон server action бүрт
 * `requireAdmin()/requireShop()/requireDriver()`-ээр давхар хийгдэнэ.
 */
const { auth } = NextAuth(authConfig);

const ROLE_PREFIX = {
  ADMIN: "/admin",
  SHOP: "/shop",
  DRIVER: "/driver",
} as const;

export default auth((req) => {
  const { nextUrl } = req;
  const user = req.auth?.user;
  const path = nextUrl.pathname;

  // Нэвтрээгүй хүнд нээлттэй хуудсууд
  const isLoginPage = path === "/login";
  const isRegisterPage = path === "/register";
  const isProtected =
    path.startsWith("/admin") ||
    path.startsWith("/shop") ||
    path.startsWith("/driver");

  // Нэвтрээгүй хэрэглэгч хамгаалагдсан хуудас руу орох гэвэл → /login
  if (!user && isProtected) {
    const loginUrl = new URL("/login", nextUrl);
    loginUrl.searchParams.set("callbackUrl", path);
    return NextResponse.redirect(loginUrl);
  }

  if (user) {
    const home = `${ROLE_PREFIX[user.role]}/dashboard`;

    // Нэвтэрсэн хэрэглэгч login/register хуудас руу орвол → өөрийн самбар руу
    if (isLoginPage || isRegisterPage) {
      return NextResponse.redirect(new URL(home, nextUrl));
    }

    // Өөр role-ийн хэсэг рүү орох гэвэл → өөрийн самбар руу
    if (isProtected && !path.startsWith(ROLE_PREFIX[user.role])) {
      return NextResponse.redirect(new URL(home, nextUrl));
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    /*
     * Дараахаас бусад бүх зам дээр ажиллана:
     * - /api/auth (Auth.js өөрийн endpoint)
     * - _next/static, _next/image, favicon, зураг
     */
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
