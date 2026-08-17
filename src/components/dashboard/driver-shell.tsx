"use client";

import { Home, LogOut, Package, User } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { logoutAction } from "@/lib/auth/actions";
import type { NotificationItem } from "@/lib/services/notification";
import { cn } from "@/lib/utils";

const BOTTOM_NAV = [
  { label: "Нүүр", href: "/driver/dashboard", Icon: Home },
  { label: "Хүргэлт", href: "/driver/deliveries", Icon: Package },
  { label: "Профайл", href: "/driver/profile", Icon: User },
] as const;

type DriverShellProps = {
  driverName: string;
  /** Профайлын зураг (байхгүй бол нэрийн эхний үсэг) */
  driverImageUrl?: string | null;
  notifications: NotificationItem[];
  unreadCount: number;
  children: ReactNode;
};

/**
 * Жолоочийн бүтэц — mobile-first.
 * Доод navbar том товчтой, эрхий хуруугаар хүрэхэд тохиромжтой.
 */
export function DriverShell({
  driverName,
  driverImageUrl,
  notifications,
  unreadCount,
  children,
}: DriverShellProps) {
  const pathname = usePathname();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
      <header className="bg-card/90 sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b px-4 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="bg-brand text-brand-foreground flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-semibold">
            {driverImageUrl ? (
              <Image
                src={driverImageUrl}
                alt={driverName}
                width={72}
                height={72}
                className="size-full object-cover"
              />
            ) : (
              driverName.charAt(0).toUpperCase()
            )}
          </span>
          <div className="min-w-0">
            <p className="text-muted-foreground text-xs">Сайн байна уу,</p>
            <p className="truncate font-semibold">{driverName}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <NotificationBell items={notifications} unreadCount={unreadCount} />
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="icon" aria-label="Гарах">
              <LogOut className="size-5" />
            </Button>
          </form>
        </div>
      </header>

      <main className="flex-1 p-4 pb-28">{children}</main>

      <nav className="bg-card/95 pb-safe fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-lg border-t backdrop-blur">
        <ul className="grid grid-cols-3">
          {BOTTOM_NAV.map(({ label, href, Icon }) => {
            const isActive =
              pathname === href || pathname.startsWith(`${href}/`);

            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center gap-1 px-2 pt-3 pb-2 text-xs transition-colors",
                    isActive
                      ? "text-brand font-medium"
                      : "text-muted-foreground",
                  )}
                >
                  <Icon className="size-5" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
