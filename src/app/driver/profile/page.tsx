import { Bike, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  AvatarCard,
  PasswordCard,
  ProfileInfoCard,
} from "@/components/profile/profile-cards";
import { Card } from "@/components/ui/card";
import { requireDriver } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma/client";
import { getOwnProfile } from "@/lib/services/account";
import { startOfToday } from "@/lib/services/dashboard";
import { isImageUploadConfigured } from "@/lib/services/upload";
import { formatCurrency, formatNumber } from "@/lib/utils/format";
import { VEHICLE_TYPE_LABEL } from "@/lib/utils/labels";
import { DriverStatusSwitch } from "./status-switch";

export const metadata: Metadata = { title: "Профайл" };

export default async function DriverProfilePage() {
  const { session, driverId } = await requireDriver();

  const [driver, profile, todayStats, totalStats] = await Promise.all([
    prisma.driver.findUnique({
      where: { id: driverId },
      select: {
        vehicleType: true,
        vehicleNumber: true,
        status: true,
      },
    }),
    getOwnProfile(session.user.id),
    prisma.delivery.aggregate({
      where: {
        driverId,
        status: "COMPLETED",
        completedAt: { gte: startOfToday() },
      },
      _count: { _all: true },
      _sum: { driverEarning: true },
    }),
    prisma.delivery.aggregate({
      where: { driverId, status: "COMPLETED" },
      _count: { _all: true },
      _sum: { driverEarning: true },
    }),
  ]);

  if (!driver || !profile) notFound();

  const uploadEnabled = isImageUploadConfigured();

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">Профайл</h1>

      <AvatarCard
        profile={profile}
        uploadEnabled={uploadEnabled}
        subtitle="Жолооч"
      />

      {/* Ажиллах төлөв */}
      <Card className="gap-3 p-5">
        <div>
          <p className="text-sm font-medium">Ажиллах төлөв</p>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Сул үед танд шинэ хүргэлт оноогдоно
          </p>
        </div>
        <DriverStatusSwitch current={driver.status} />
      </Card>

      {/* Тооцоо */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="gap-0 p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-xs">
            <Wallet className="size-4" />
            Өнөөдрийн орлого
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums">
            {formatCurrency(todayStats._sum.driverEarning ?? 0)}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {formatNumber(todayStats._count._all)} хүргэлт
          </p>
        </Card>

        <Card className="gap-0 p-4">
          <div className="text-muted-foreground flex items-center gap-2 text-xs">
            <Wallet className="size-4" />
            Нийт орлого
          </div>
          <p className="mt-2 text-xl font-semibold tabular-nums">
            {formatCurrency(totalStats._sum.driverEarning ?? 0)}
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            {formatNumber(totalStats._count._all)} хүргэлт
          </p>
        </Card>
      </div>

      {/* Өөрөө засах боломжтой мэдээлэл */}
      <ProfileInfoCard profile={profile} />

      {/* Зөвхөн админ өөрчилдөг мэдээлэл */}
      <Card className="gap-0 p-0">
        <div className="flex items-center gap-2 border-b px-5 py-4">
          <Bike className="text-muted-foreground size-4" />
          <h2 className="font-medium">Тээврийн хэрэгсэл</h2>
        </div>
        <div className="flex items-center justify-between gap-3 px-5 py-4 text-sm">
          <span className="text-muted-foreground">Төрөл</span>
          <span className="font-medium">
            {VEHICLE_TYPE_LABEL[driver.vehicleType]}
            {driver.vehicleNumber ? ` · ${driver.vehicleNumber}` : ""}
          </span>
        </div>
        <p className="text-muted-foreground border-t px-5 py-3 text-xs">
          Тээврийн хэрэгслийн мэдээллийг зөвхөн админ өөрчилнө.
        </p>
      </Card>

      <PasswordCard />
    </div>
  );
}
