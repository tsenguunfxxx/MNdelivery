"use client";

import { LogOut, Menu, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { logoutAction } from "@/lib/auth/actions";
import type { NotificationItem } from "@/lib/services/notification";
import { cn } from "@/lib/utils";

export type NavItem = {
  /** Цэсний монгол нэр */
  label: string;
  href: string;
  /** lucide icon-ыг element хэлбэрээр дамжуулна (server → client боломжтой) */
  icon: ReactNode;
};

type AppShellProps = {
  /** Хажуугийн үндсэн цэс */
  nav: NavItem[];
  /** Доод хэсгийн цэс (Тохиргоо гэх мэт) */
  footerNav?: NavItem[];
  userName: string;
  /** Профайлын зураг (байхгүй бол нэрийн эхний үсэг харагдана) */
  userImageUrl?: string | null;
  /** "Админ" / дэлгүүрийн нэр гэх мэт */
  userRoleLabel: string;
  notifications: NotificationItem[];
  unreadCount: number;
  children: ReactNode;
};

/**
 * Admin болон Shop-д зориулсан ерөнхий бүтэц.
 * Desktop дээр хажуугийн бараан цэс, mobile дээр Sheet болж хумигдана.
 */
export function AppShell({
  nav,
  footerNav = [],
  userName,
  userImageUrl,
  userRoleLabel,
  notifications,
  unreadCount,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="bg-sidebar border-sidebar-border hidden w-64 shrink-0 flex-col border-r lg:flex">
        <SidebarContent nav={nav} footerNav={footerNav} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Дээд самбар */}
        <header className="bg-card/80 sticky top-0 z-20 flex h-16 items-center gap-3 border-b px-4 backdrop-blur sm:px-6">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Цэс нээх"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="bg-sidebar w-64 border-none p-0"
            >
              <SheetHeader className="sr-only">
                <SheetTitle>Үндсэн цэс</SheetTitle>
              </SheetHeader>
              <SidebarContent
                nav={nav}
                footerNav={footerNav}
                onNavigate={() => setMobileOpen(false)}
              />
            </SheetContent>
          </Sheet>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{userRoleLabel}</p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell items={notifications} unreadCount={unreadCount} />
            <div className="hidden text-right sm:block">
              <p className="text-sm leading-tight font-medium">{userName}</p>
            </div>
            <span className="bg-brand text-brand-foreground flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold">
              {userImageUrl ? (
                <Image
                  src={userImageUrl}
                  alt={userName}
                  width={72}
                  height={72}
                  className="size-full object-cover"
                />
              ) : (
                userName.charAt(0).toUpperCase()
              )}
            </span>
            <LogoutButton />
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

function SidebarContent({
  nav,
  footerNav,
  onNavigate,
}: {
  nav: NavItem[];
  footerNav: NavItem[];
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  /*
   * Идэвхтэй цэсийг ХАМГИЙН УРТ таарцаар нь сонгоно.
   *
   * /admin/shops/sales нь /admin/shops-ын угтвартай тул энгийн `startsWith`
   * ашиглавал хоёулаа зэрэг тодрох болно. Илүү тодорхой (урт) хаяг ялна.
   */
  const activeHref = [...nav, ...footerNav]
    .filter(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    )
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  const renderItem = (item: NavItem) => {
    const isActive = item.href === activeHref;

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
            : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
        )}
      >
        <span className={cn("shrink-0", isActive && "text-brand")}>
          {item.icon}
        </span>
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-3 px-5">
        <span className="bg-brand text-brand-foreground flex size-9 items-center justify-center rounded-lg">
          <Truck className="size-4.5" />
        </span>
        <span className="truncate font-semibold text-white">
          MNDelivery
        </span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {nav.map(renderItem)}
      </nav>

      {footerNav.length > 0 && (
        <div className="border-sidebar-border space-y-1 border-t px-3 py-3">
          {footerNav.map(renderItem)}
        </div>
      )}
    </div>
  );
}

function LogoutButton() {
  return (
    <form action={logoutAction}>
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        aria-label="Гарах"
        title="Гарах"
      >
        <LogOut className="size-4.5" />
      </Button>
    </form>
  );
}
