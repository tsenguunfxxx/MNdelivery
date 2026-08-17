"use client";

import { Loader2, LockKeyhole, Mail, Truck } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useActionState } from "react";
import { BrandPanel } from "@/components/auth/brand-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginAction, type LoginState } from "./actions";

const initialState: LoginState = {};

/**
 * Нэвтрэх хуудас.
 * Зүүн тал: брэнд хэсэг (desktop). Баруун тал: нэвтрэх форм (бүх дэлгэц).
 */
export default function LoginPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <BrandPanel />
      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <Suspense fallback={<FormSkeleton />}>
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}

function LoginForm() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/";
  const urlError = searchParams.get("error");

  const [state, formAction, pending] = useActionState(
    loginAction,
    initialState,
  );

  const accessError =
    urlError === "no-shop"
      ? "Таны бүртгэл дэлгүүрт холбогдоогүй байна. Админд хандана уу."
      : urlError === "no-driver"
        ? "Таны бүртгэл жолоочийн мэдээлэлтэй холбогдоогүй байна. Админд хандана уу."
        : null;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <span className="bg-brand text-brand-foreground mb-6 flex size-11 items-center justify-center rounded-xl lg:hidden">
          <Truck className="size-5" />
        </span>
        <h2 className="text-2xl font-semibold tracking-tight">Нэвтрэх</h2>
        <p className="text-muted-foreground text-sm">
          Бүртгэлтэй имэйл, нууц үгээ оруулна уу.
        </p>
      </div>

      <form action={formAction} className="space-y-5" noValidate>
        <input type="hidden" name="callbackUrl" value={callbackUrl} />

        {(state.error || accessError) && (
          <p
            role="alert"
            className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
          >
            {state.error ?? accessError}
          </p>
        )}

        <div className="space-y-2">
          <Label htmlFor="email">Имэйл</Label>
          <div className="relative">
            <Mail className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="admin@delivery.mn"
              aria-invalid={Boolean(state.fieldErrors?.email)}
              className="h-11 pl-9"
              disabled={pending}
              required
            />
          </div>
          {state.fieldErrors?.email && (
            <p className="text-destructive text-xs">
              {state.fieldErrors.email}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Нууц үг</Label>
          <div className="relative">
            <LockKeyhole className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              aria-invalid={Boolean(state.fieldErrors?.password)}
              className="h-11 pl-9"
              disabled={pending}
              required
            />
          </div>
          {state.fieldErrors?.password && (
            <p className="text-destructive text-xs">
              {state.fieldErrors.password}
            </p>
          )}
        </div>

        <Button type="submit" className="h-11 w-full text-sm" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Нэвтэрч байна...
            </>
          ) : (
            "Нэвтрэх"
          )}
        </Button>
      </form>

      <div className="space-y-2 text-center">
        <Link
          href="/register"
          className="text-brand text-sm font-medium underline-offset-4 hover:underline"
        >
          Бүртгүүлэх
        </Link>
        <p className="text-muted-foreground text-xs">
          Нууц үгээ мартсан бол системийн админд хандана уу.
        </p>
      </div>
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-5">
      <div className="bg-muted h-8 w-32 animate-pulse rounded-md" />
      <div className="bg-muted h-11 w-full animate-pulse rounded-lg" />
      <div className="bg-muted h-11 w-full animate-pulse rounded-lg" />
      <div className="bg-muted h-11 w-full animate-pulse rounded-lg" />
    </div>
  );
}
