import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  Package,
  Settings,
  ShoppingCart,
  Users,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/dashboard/app-shell";
import { requireShop } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma/client";
import { getOwnProfile } from "@/lib/services/account";
import { getNotifications } from "@/lib/services/notification";

const NAV: NavItem[] = [
  {
    label: "Хянах самбар",
    href: "/shop/dashboard",
    icon: <LayoutDashboard className="size-4.5" />,
  },
  {
    label: "Бүтээгдэхүүн",
    href: "/shop/products",
    icon: <Package className="size-4.5" />,
  },
  {
    label: "Үлдэгдэл",
    href: "/shop/inventory",
    icon: <Boxes className="size-4.5" />,
  },
  {
    label: "Захиалга",
    href: "/shop/orders",
    icon: <ShoppingCart className="size-4.5" />,
  },
  {
    label: "Тайлан",
    href: "/shop/reports",
    icon: <BarChart3 className="size-4.5" />,
  },
  {
    label: "Хэрэглэгчид",
    href: "/shop/customers",
    icon: <Users className="size-4.5" />,
  },
];

const FOOTER_NAV: NavItem[] = [
  {
    label: "Тохиргоо",
    href: "/shop/settings",
    icon: <Settings className="size-4.5" />,
  },
];

/** SHOP хэсгийн server-side хамгаалалт. */
export default async function ShopLayout({ children }: LayoutProps<"/shop">) {
  const { session, shopId } = await requireShop();

  const [shop, { items, unreadCount }, profile] = await Promise.all([
    prisma.shop.findUnique({
      where: { id: shopId },
      select: { name: true },
    }),
    getNotifications(session.user.id),
    getOwnProfile(session.user.id),
  ]);

  return (
    <AppShell
      nav={NAV}
      footerNav={FOOTER_NAV}
      userName={profile?.name ?? session.user.name ?? "Хэрэглэгч"}
      userImageUrl={profile?.imageUrl}
      userRoleLabel={shop?.name ?? "Дэлгүүр"}
      notifications={items}
      unreadCount={unreadCount}
    >
      {children}
    </AppShell>
  );
}
