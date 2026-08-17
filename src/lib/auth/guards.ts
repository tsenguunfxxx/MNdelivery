import { redirect } from "next/navigation";
import type { Session } from "next-auth";
import { auth } from "@/auth";
import type { UserRole } from "@/generated/prisma/enums";

/**
 * Server-side authorization.
 *
 * Frontend дээрх шалгалт нь зөвхөн UI нуухад зориулагдсан.
 * Бодит эрхийн шалгалт ЭНД болон Prisma query-ийн `where` дотор хийгдэнэ.
 */

export const FORBIDDEN_MESSAGE = "Та энэ үйлдлийг хийх эрхгүй байна.";
export const UNAUTHENTICATED_MESSAGE = "Нэвтэрч орно уу.";

export function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "ADMIN":
      return "/admin/dashboard";
    case "SHOP":
      return "/shop/dashboard";
    case "DRIVER":
      return "/driver/dashboard";
  }
}

export async function getSession(): Promise<Session | null> {
  return auth();
}

// ─── Page / Layout guard-ууд (буруу бол redirect) ───────────────

export async function requireAuth(): Promise<Session> {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session;
}

async function requireRole(role: UserRole): Promise<Session> {
  const session = await requireAuth();
  if (session.user.role !== role) {
    redirect(dashboardPathForRole(session.user.role));
  }
  return session;
}

export async function requireAdmin(): Promise<Session> {
  return requireRole("ADMIN");
}

/** SHOP хэрэглэгч + түүний shopId-г буцаана. */
export async function requireShop(): Promise<{
  session: Session;
  shopId: string;
}> {
  const session = await requireRole("SHOP");
  const shopId = session.user.shopId;

  // SHOP эрхтэй ч дэлгүүрт холбогдоогүй бол системд хандах боломжгүй
  if (!shopId) redirect("/login?error=no-shop");

  return { session, shopId };
}

/** DRIVER хэрэглэгч + түүний driverId-г буцаана. */
export async function requireDriver(): Promise<{
  session: Session;
  driverId: string;
}> {
  const session = await requireRole("DRIVER");
  const driverId = session.user.driverId;

  if (!driverId) redirect("/login?error=no-driver");

  return { session, driverId };
}

// ─── Server Action guard-ууд (буруу бол Error шиднэ) ────────────

export async function assertAdmin(): Promise<Session> {
  const session = await auth();
  if (!session?.user) throw new Error(UNAUTHENTICATED_MESSAGE);
  if (session.user.role !== "ADMIN") throw new Error(FORBIDDEN_MESSAGE);
  return session;
}

export async function assertShop(): Promise<{
  session: Session;
  shopId: string;
}> {
  const session = await auth();
  if (!session?.user) throw new Error(UNAUTHENTICATED_MESSAGE);
  if (session.user.role !== "SHOP" || !session.user.shopId) {
    throw new Error(FORBIDDEN_MESSAGE);
  }
  return { session, shopId: session.user.shopId };
}

export async function assertDriver(): Promise<{
  session: Session;
  driverId: string;
}> {
  const session = await auth();
  if (!session?.user) throw new Error(UNAUTHENTICATED_MESSAGE);
  if (session.user.role !== "DRIVER" || !session.user.driverId) {
    throw new Error(FORBIDDEN_MESSAGE);
  }
  return { session, driverId: session.user.driverId };
}
