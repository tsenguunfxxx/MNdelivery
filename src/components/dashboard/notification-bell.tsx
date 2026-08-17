"use client";

import { Bell, Check, Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { NotificationItem } from "@/lib/services/notification";
import { markNotificationsReadAction } from "@/lib/services/notification-actions";
import { cn } from "@/lib/utils";
import { formatDateTime, formatNumber } from "@/lib/utils/format";

type NotificationBellProps = {
  items: NotificationItem[];
  unreadCount: number;
};

/** Толгой хэсгийн мэдэгдлийн хонх. */
export function NotificationBell({
  items,
  unreadCount,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const markAllRead = () => {
    startTransition(async () => {
      const result = await markNotificationsReadAction();

      if (!result.ok) toast.error(result.error ?? "Алдаа гарлаа.");
    });
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={`Мэдэгдэл${unreadCount > 0 ? ` (${unreadCount} шинэ)` : ""}`}
        >
          <Bell className="size-4.5" />
          {unreadCount > 0 && (
            <span className="bg-destructive absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-medium text-white tabular-nums">
              {unreadCount > 9 ? "9+" : formatNumber(unreadCount)}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-medium">Мэдэгдэл</p>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              disabled={pending}
              className="text-brand flex items-center gap-1 text-xs hover:underline"
            >
              {pending ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Check className="size-3" />
              )}
              Бүгдийг уншсан
            </button>
          )}
        </div>

        {items.length === 0 ? (
          <p className="text-muted-foreground px-4 py-8 text-center text-sm">
            Мэдэгдэл байхгүй байна.
          </p>
        ) : (
          <ul className="max-h-96 divide-y overflow-y-auto">
            {items.map((item) => (
              <li
                key={item.id}
                className={cn(
                  "px-4 py-3",
                  !item.isRead && "bg-brand/5",
                )}
              >
                <div className="flex items-start gap-2">
                  {!item.isRead && (
                    <span className="bg-brand mt-1.5 size-1.5 shrink-0 rounded-full" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{item.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {item.message}
                    </p>
                    <p className="text-muted-foreground/70 mt-1 text-[11px] tabular-nums">
                      {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
