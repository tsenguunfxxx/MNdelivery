"use client";

import { Camera, Loader2, Lock, Save, UserRound } from "lucide-react";
import Image from "next/image";
import { useActionState, useRef, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { OwnProfile } from "@/lib/services/account";
import {
  changeOwnPasswordAction,
  updateProfileAction,
  uploadAvatarAction,
} from "@/lib/services/profile-actions";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import { compressImage } from "@/lib/utils/image";

/**
 * Өөрийн профайлын нийтлэг картууд.
 * Админ, жолооч, дэлгүүр гурвуулаа ижил компонент ашиглана.
 */

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-destructive text-xs">{message}</p>;
}

function StatusMessage({
  ok,
  message,
  error,
}: {
  ok?: boolean;
  message?: string;
  error?: string;
}) {
  if (error) return <p className="text-destructive text-sm">{error}</p>;
  if (ok && message) return <p className="text-sm text-emerald-600">{message}</p>;
  return null;
}

// ─────────────────────────────────────────────────────────────
// Аватар
// ─────────────────────────────────────────────────────────────

export function AvatarCard({
  profile,
  uploadEnabled,
  subtitle,
}: {
  profile: OwnProfile;
  uploadEnabled: boolean;
  subtitle?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    startTransition(async () => {
      // Аватарт 512px хангалттай — сүлжээ, хадгалалт хэмнэнэ
      const compressed = await compressImage(file, 512);

      const formData = new FormData();
      formData.set("avatar", compressed);

      const result = await uploadAvatarAction(INITIAL_FORM_STATE, formData);

      if (result.ok) toast.success(result.message ?? "Зураг шинэчлэгдлээ.");
      else toast.error(result.error ?? "Алдаа гарлаа.");
    });
  };

  return (
    <Card className="items-center gap-3 p-6 text-center">
      <span className="bg-accent text-muted-foreground flex size-20 items-center justify-center overflow-hidden rounded-full text-2xl font-semibold">
        {profile.imageUrl ? (
          <Image
            src={profile.imageUrl}
            alt={profile.name}
            width={160}
            height={160}
            className="size-full object-cover"
          />
        ) : (
          profile.name.charAt(0).toUpperCase()
        )}
      </span>

      <div>
        <p className="text-lg font-semibold">{profile.name}</p>
        <p className="text-muted-foreground text-sm">
          {subtitle ?? profile.email}
        </p>
      </div>

      {uploadEnabled ? (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFile}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => inputRef.current?.click()}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Camera className="size-4" />
            )}
            {profile.imageUrl ? "Зураг солих" : "Зураг нэмэх"}
          </Button>
        </>
      ) : (
        <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-2 text-xs">
          Зураг хадгалах тохиргоо хийгдээгүй байна.
        </p>
      )}
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────
// Үндсэн мэдээлэл
// ─────────────────────────────────────────────────────────────

export function ProfileInfoCard({ profile }: { profile: OwnProfile }) {
  const [state, formAction, pending] = useActionState(
    updateProfileAction,
    INITIAL_FORM_STATE,
  );

  return (
    <Card className="gap-0 p-0">
      <div className="flex items-center gap-2 border-b px-5 py-4">
        <UserRound className="text-muted-foreground size-4" />
        <h2 className="font-medium">Хувийн мэдээлэл</h2>
      </div>

      <form action={formAction} className="space-y-4 p-5" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="profile-name">Нэр</Label>
          {/*
            `autoComplete`-ыг ТОДОРХОЙ зааж өгнө. Эс бөгөөс браузер "name"
            талбарыг таамаглаж, хадгалсан өөр утгаараа чимээгүй сольж
            болзошгүй — хэрэглэгчийн нэр санамсаргүй өөрчлөгдөнө.
          */}
          <Input
            id="profile-name"
            name="name"
            autoComplete="name"
            defaultValue={profile.name}
            maxLength={100}
            required
          />
          <FieldError message={state.fieldErrors?.name} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="profile-email">Нэвтрэх имэйл</Label>
            <Input
              id="profile-email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={profile.email}
              required
            />
            <FieldError message={state.fieldErrors?.email} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="profile-phone">Утас</Label>
            <Input
              id="profile-phone"
              name="phone"
              inputMode="numeric"
              maxLength={8}
              defaultValue={profile.phone ?? ""}
            />
            <FieldError message={state.fieldErrors?.phone} />
          </div>
        </div>

        <StatusMessage
          ok={state.ok}
          message={state.message}
          error={state.error}
        />

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Save className="size-4" />
            )}
            Хадгалах
          </Button>
        </div>
      </form>
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────
// Нууц үг солих
// ─────────────────────────────────────────────────────────────

export function PasswordCard() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    async (prevState: typeof INITIAL_FORM_STATE, formData: FormData) => {
      const result = await changeOwnPasswordAction(prevState, formData);
      if (result.ok) formRef.current?.reset();
      return result;
    },
    INITIAL_FORM_STATE,
  );

  return (
    <Card className="gap-0 p-0">
      <div className="flex items-center gap-2 border-b px-5 py-4">
        <Lock className="text-muted-foreground size-4" />
        <h2 className="font-medium">Нууц үг солих</h2>
      </div>

      <form ref={formRef} action={formAction} className="space-y-4 p-5" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="currentPassword">Одоогийн нууц үг</Label>
          <Input
            id="currentPassword"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
          />
          <FieldError message={state.fieldErrors?.currentPassword} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">Шинэ нууц үг</Label>
            <Input
              id="newPassword"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <FieldError message={state.fieldErrors?.newPassword} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">Шинэ нууц үг (давтах)</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
            <FieldError message={state.fieldErrors?.confirmPassword} />
          </div>
        </div>

        <StatusMessage
          ok={state.ok}
          message={state.message}
          error={state.error}
        />

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Lock className="size-4" />
            )}
            Нууц үг солих
          </Button>
        </div>
      </form>
    </Card>
  );
}
