import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  AvatarCard,
  PasswordCard,
  ProfileInfoCard,
} from "@/components/profile/profile-cards";
import { Card } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { getOwnProfile } from "@/lib/services/account";
import { isImageUploadConfigured } from "@/lib/services/upload";
import { formatDate, formatDateTime } from "@/lib/utils/format";
import { USER_ROLE_LABEL } from "@/lib/utils/labels";

export const metadata: Metadata = { title: "Миний профайл" };

export default async function AdminProfilePage() {
  const session = await requireAdmin();

  const profile = await getOwnProfile(session.user.id);
  if (!profile) notFound();

  const uploadEnabled = isImageUploadConfigured();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Миний профайл</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Хувийн мэдээлэл, профайлын зураг болон нэвтрэх нууц үг
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <ProfileInfoCard profile={profile} />
          <PasswordCard />
        </div>

        <div className="space-y-4">
          <AvatarCard
            profile={profile}
            uploadEnabled={uploadEnabled}
            subtitle={USER_ROLE_LABEL[profile.role]}
          />

          <Card className="gap-0 p-0">
            <div className="border-b px-5 py-4">
              <h2 className="font-medium">Бүртгэлийн мэдээлэл</h2>
            </div>
            <dl className="space-y-3 p-5 text-sm">
              <Row label="Эрх" value={USER_ROLE_LABEL[profile.role]} />
              <Row label="Бүртгэгдсэн" value={formatDate(profile.createdAt)} />
              <Row
                label="Сүүлд нэвтэрсэн"
                value={
                  profile.lastLoginAt
                    ? formatDateTime(profile.lastLoginAt)
                    : "—"
                }
              />
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate font-medium tabular-nums">{value}</dd>
    </div>
  );
}
