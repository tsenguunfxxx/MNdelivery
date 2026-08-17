"use client";

import { ImagePlus, Loader2, Save, Store } from "lucide-react";
import Image from "next/image";
import { useActionState, useRef, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ShopProfile } from "@/lib/services/shop";
import { compressImage } from "@/lib/utils/image";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import { updateShopProfileAction, uploadShopLogoAction } from "./actions";

/** Талбарын алдааг доор нь харуулна. */
function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-destructive text-xs">{message}</p>;
}

// ─────────────────────────────────────────────────────────────
// 1. Дэлгүүрийн үндсэн мэдээлэл
// ─────────────────────────────────────────────────────────────

export function ShopProfileForm({ shop }: { shop: ShopProfile }) {
  const [state, formAction, pending] = useActionState(
    updateShopProfileAction,
    INITIAL_FORM_STATE,
  );

  return (
    <Card className="gap-0 p-0">
      <div className="flex items-center gap-2 border-b px-5 py-4">
        <Store className="text-muted-foreground size-4" />
        <h2 className="font-medium">Дэлгүүрийн мэдээлэл</h2>
      </div>

      <form action={formAction} className="space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="name">Дэлгүүрийн нэр</Label>
            <Input
              id="name"
              name="name"
              defaultValue={shop.name}
              maxLength={100}
              required
            />
            <FieldError message={state.fieldErrors?.name} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">Утас</Label>
            <Input
              id="phone"
              name="phone"
              inputMode="numeric"
              defaultValue={shop.phone}
              maxLength={8}
              required
            />
            <FieldError message={state.fieldErrors?.phone} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Имэйл</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={shop.email ?? ""}
            />
            <FieldError message={state.fieldErrors?.email} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="address">Хаяг</Label>
            <Input
              id="address"
              name="address"
              defaultValue={shop.address ?? ""}
              maxLength={255}
            />
            <FieldError message={state.fieldErrors?.address} />
          </div>
        </div>

        {/* Лого нь тусдаа байршуулагддаг тул одоогийн утгыг хамт илгээнэ */}
        <input type="hidden" name="logoUrl" value={shop.logoUrl ?? ""} />

        {state.error && <p className="text-destructive text-sm">{state.error}</p>}
        {state.ok && state.message && (
          <p className="text-sm text-emerald-600">{state.message}</p>
        )}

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
// 2. Лого
// ─────────────────────────────────────────────────────────────

export function ShopLogoForm({
  shop,
  uploadEnabled,
}: {
  shop: ShopProfile;
  uploadEnabled: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    startTransition(async () => {
      // Browser талд багасгаснаар сүлжээ болон хадгалалт хэмнэнэ
      const compressed = await compressImage(file, 600);

      const formData = new FormData();
      formData.set("logo", compressed);

      const result = await uploadShopLogoAction(INITIAL_FORM_STATE, formData);

      if (result.ok) toast.success(result.message ?? "Лого шинэчлэгдлээ.");
      else toast.error(result.error ?? "Алдаа гарлаа.");
    });
  };

  return (
    <Card className="gap-0 p-0">
      <div className="flex items-center gap-2 border-b px-5 py-4">
        <ImagePlus className="text-muted-foreground size-4" />
        <h2 className="font-medium">Лого</h2>
      </div>

      <div className="flex items-center gap-4 p-5">
        <span className="bg-accent flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border">
          {shop.logoUrl ? (
            <Image
              src={shop.logoUrl}
              alt={shop.name}
              width={160}
              height={160}
              className="size-full object-cover"
            />
          ) : (
            <Store className="text-muted-foreground size-7" />
          )}
        </span>

        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-muted-foreground text-xs">
            JPG, PNG эсвэл WEBP. Дээд тал нь 5MB.
          </p>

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
                disabled={pending}
                onClick={() => inputRef.current?.click()}
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ImagePlus className="size-4" />
                )}
                {shop.logoUrl ? "Лого солих" : "Лого нэмэх"}
              </Button>
            </>
          ) : (
            <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-2 text-xs">
              Зураг хадгалах тохиргоо хийгдээгүй байна. Админд хандана уу.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
