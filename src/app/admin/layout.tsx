import {
  BarChart3,
  LayoutDashboard,
  Package,
  ScrollText,
  Settings,
  ShoppingCart,
  Store,
  TrendingUp,
  UserCog,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { AppShell, type NavItem } from "@/components/dashboard/app-shell";
import { requireAdmin } from "@/lib/auth/guards";
import { getOwnProfile } from "@/lib/services/account";
import { getNotifications } from "@/lib/services/notification";

const NAV: NavItem[] = [
  {
    label: "Хянах самбар",
    href: "/admin/dashboard",
    icon: <LayoutDashboard className="size-4.5" />,
  },
  {
    label: "Дэлгүүрүүд",
    href: "/admin/shops",
    icon: <Store className="size-4.5" />,
  },
  {
    label: "Дэлгүүрийн борлуулалт",
    href: "/admin/shops/sales",
    icon: <TrendingUp className="size-4.5" />,
  },
  {
    label: "Жолооч нар",
    href: "/admin/drivers",
    icon: <Users className="size-4.5" />,
  },
  {
    label: "Хэрэглэгчид",
    href: "/admin/users",
    icon: <UserCog className="size-4.5" />,
  },
  {
    label: "Захиалгууд",
    href: "/admin/orders",
    icon: <ShoppingCart className="size-4.5" />,
  },
  {
    label: "Бараа",
    href: "/admin/products",
    icon: <Package className="size-4.5" />,
  },
  {
    label: "Төлбөр",
    href: "/admin/payments",
    icon: <Wallet className="size-4.5" />,
  },
  {
    label: "Тайлан",
    href: "/admin/reports",
    icon: <BarChart3 className="size-4.5" />,
  },
];

const FOOTER_NAV: NavItem[] = [
  {
    label: "Миний профайл",
    href: "/admin/profile",
    icon: <UserRound className="size-4.5" />,
  },
  {
    label: "Аудит бүртгэл",
    href: "/admin/audit",
    icon: <ScrollText className="size-4.5" />,
  },
  {
    label: "Тохиргоо",
    href: "/admin/settings",
    icon: <Settings className="size-4.5" />,
  },
];

/** ADMIN хэсгийн server-side хамгаалалт. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const session = await requireAdmin();
  const [{ items, unreadCount }, profile] = await Promise.all([
    getNotifications(session.user.id),
    getOwnProfile(session.user.id),
  ]);

  return (
    <AppShell
      nav={NAV}
      footerNav={FOOTER_NAV}
      userName={profile?.name ?? session.user.name ?? "Админ"}
      userImageUrl={profile?.imageUrl}
      userRoleLabel="Админ самбар"
      notifications={items}
      unreadCount={unreadCount}
    >
      {children}
    </AppShell>
  );
}
