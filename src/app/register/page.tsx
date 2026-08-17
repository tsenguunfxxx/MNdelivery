"use client";

import { CheckCircle2, Loader2, Store, Truck } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { BrandPanel } from "@/components/auth/brand-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import { registerShopAction } from "./actions";

/**
 * Дэлгүүр өөрөө бүртгүүлэх нээлттэй хуудас.
 *
 * Хүсэлт илгээгдсэний дараа дэлгүүр `PENDING` төлөвтэй үүсч, админ
 * баталгаажуулах хүртэл нэвтрэх боломжгүй.
 */
export default function RegisterPage() {
  const [state, formAction, pending] = useActionState(
    registerShopAction,
    INITIAL_FORM_STATE,
  );

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <BrandPanel headline="Дэлгүүрээ бүртгүүлж, хүргэлтээ бидэнд даатгаарай" />

      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          {state.ok ? <SuccessPanel /> : null}

          {!state.ok && (
            <RegisterForm
              state={state}
              formAction={formAction}
              pending={pending}
            />
          )}
        </div>
      </section>
    </main>
  );
}

function SuccessPanel() {
  return (
    <div className="space-y-6 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
        <CheckCircle2 className="size-7" />
      </span>

      <div className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight">
          Хүсэлт илгээгдлээ
        </h2>
        <p className="text-muted-foreground text-sm">
          Админ таны бүртгэлийг хянаж баталгаажуулна. Баталгаажсаны дараа
          бүртгүүлсэн имэйл, нууц үгээрээ нэвтэрч орно уу.
        </p>
      </div>

      <Button asChild className="h-11 w-full">
        <Link href="/login">Нэвтрэх хуудас руу</Link>
      </Button>
    </div>
  );
}

type RegisterFormProps = {
  state: typeof INITIAL_FORM_STATE;
  formAction: (formData: FormData) => void;
  pending: boolean;
};

function RegisterForm({ state, formAction, pending }: RegisterFormProps) {
  const errors = state.fieldErrors ?? {};

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <span className="bg-brand text-brand-foreground mb-6 flex size-11 items-center justify-center rounded-xl lg:hidden">
          <Truck className="size-5" />
        </span>
        <h2 className="text-2xl font-semibold tracking-tight">
          Дэлгүүр бүртгүүлэх
        </h2>
        <p className="text-muted-foreground text-sm">
          Мэдээллээ бөглөж хүсэлт илгээнэ үү. Админ баталгаажуулсны дараа
          системд нэвтэрнэ.
        </p>
      </div>

      <form action={formAction} className="space-y-5" noValidate>
        {state.error && (
          <p
            role="alert"
            className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
          >
            {state.error}
          </p>
        )}

        <fieldset className="space-y-4" disabled={pending}>
          <legend className="text-muted-foreground mb-3 flex items-center gap-2 text-xs font-medium">
            <Store className="size-3.5" />
            ДЭЛГҮҮРИЙН МЭДЭЭЛЭЛ
          </legend>

          <Field
            label="Дэлгүүрийн нэр"
            name="name"
            error={errors.name}
            placeholder="Fashion Store"
            required
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Утас"
              name="phone"
              type="tel"
              inputMode="numeric"
              error={errors.phone}
              placeholder="99112233"
              required
            />
            <Field
              label="Хаяг"
              name="address"
              error={errors.address}
              placeholder="Сүхбаатар дүүрэг"
            />
          </div>
        </fieldset>

        <fieldset className="space-y-4 border-t pt-5" disabled={pending}>
          <legend className="text-muted-foreground mb-3 text-xs font-medium">
            НЭВТРЭХ МЭДЭЭЛЭЛ
          </legend>

          <Field
            label="Хариуцагчийн нэр"
            name="ownerName"
            autoComplete="name"
            error={errors.ownerName}
            placeholder="Болд"
            required
          />

          <Field
            label="Имэйл"
            name="ownerEmail"
            type="email"
            autoComplete="email"
            error={errors.ownerEmail}
            placeholder="shop@example.mn"
            required
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Нууц үг"
              name="password"
              type="password"
              autoComplete="new-password"
              error={errors.password}
              placeholder="8+ тэмдэгт"
              required
            />
            <Field
              label="Нууц үг давтах"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              error={errors.confirmPassword}
              placeholder="8+ тэмдэгт"
              required
            />
          </div>
        </fieldset>

        <Button type="submit" className="h-11 w-full text-sm" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Илгээж байна...
            </>
          ) : (
            "Хүсэлт илгээх"
          )}
        </Button>
      </form>

      <p className="text-center text-sm">
        <span className="text-muted-foreground">Бүртгэлтэй юу? </span>
        <Link
          href="/login"
          className="text-brand font-medium underline-offset-4 hover:underline"
        >
          Нэвтрэх
        </Link>
      </p>
    </div>
  );
}

type FieldProps = {
  label: string;
  name: string;
  error?: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
  inputMode?: "numeric" | "text" | "tel";
};

function Field({ label, name, error, ...inputProps }: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {inputProps.required && <span className="text-destructive">*</span>}
      </Label>
      <Input
        id={name}
        name={name}
        aria-invalid={Boolean(error)}
        className="h-11"
        {...inputProps}
      />
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
