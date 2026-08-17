import { DriverShell } from "@/components/dashboard/driver-shell";
import { requireDriver } from "@/lib/auth/guards";
import { getOwnProfile } from "@/lib/services/account";
import { getNotifications } from "@/lib/services/notification";

/** DRIVER хэсгийн server-side хамгаалалт. */
export default async function DriverLayout({
  children,
}: LayoutProps<"/driver">) {
  const { session } = await requireDriver();

  const [{ items, unreadCount }, profile] = await Promise.all([
    getNotifications(session.user.id),
    getOwnProfile(session.user.id),
  ]);

  return (
    <DriverShell
      driverName={profile?.name ?? session.user.name ?? "Жолооч"}
      driverImageUrl={profile?.imageUrl}
      notifications={items}
      unreadCount={unreadCount}
    >
      {children}
    </DriverShell>
  );
}
