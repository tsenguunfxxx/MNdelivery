import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  PasswordCard,
  ProfileInfoCard,
} from "@/components/profile/profile-cards";
import { Card } from "@/components/ui/card";
import { requireShop } from "@/lib/auth/guards";
import { getOwnProfile } from "@/lib/services/account";
import { getShopProfile } from "@/lib/services/shop";
import { isImageUploadConfigured } from "@/lib/services/upload";
import { formatDate, formatNumber } from "@/lib/utils/format";
import { SHOP_STATUS_LABEL } from "@/lib/utils/labels";
import { ShopLogoForm, ShopProfileForm } from "./settings-forms";

export const metadata: Metadata = { title: "Тохиргоо" };

export default async function ShopSettingsPage() {
  const { session, shopId } = await requireShop();

  const [shop, profile] = await Promise.all([
    getShopProfile(shopId),
    getOwnProfile(session.user.id),
  ]);

  if (!shop || !profile) notFound();

  // Тохиргоо дутуу бол товчийг идэвхгүй болгоно (нууц түлхүүр задрахгүй)
  const uploadEnabled = isImageUploadConfigured();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Тохиргоо</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Дэлгүүрийн мэдээлэл, лого, хувийн мэдээлэл болон нууц үг
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <ShopProfileForm shop={shop} />
          <ProfileInfoCard profile={profile} />
          <PasswordCard />
        </div>

        <div className="space-y-4">
          <ShopLogoForm shop={shop} uploadEnabled={uploadEnabled} />

          {/* Зөвхөн харах мэдээлэл — эдгээрийг дэлгүүр өөрөө өөрчилж чадахгүй */}
          <Card className="gap-0 p-0">
            <div className="border-b px-5 py-4">
              <h2 className="font-medium">Бүртгэлийн мэдээлэл</h2>
            </div>
            <dl className="space-y-3 p-5 text-sm">
              <InfoRow label="Нэвтрэх имэйл" value={session.user.email ?? "—"} />
              <InfoRow
                label="Дэлгүүрийн төлөв"
                value={SHOP_STATUS_LABEL[shop.status]}
              />
              <InfoRow
                label="Бүртгэгдсэн"
                value={formatDate(shop.createdAt)}
              />
              <InfoRow
                label="Барааны тоо"
                value={formatNumber(shop._count.products)}
              />
              <InfoRow
                label="Захиалгын тоо"
                value={formatNumber(shop._count.orders)}
              />
            </dl>
            <p className="text-muted-foreground border-t px-5 py-3 text-xs">
              Дэлгүүрийн төлвийг зөвхөн админ өөрчилнө.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate font-medium tabular-nums">{value}</dd>
    </div>
  );
}
