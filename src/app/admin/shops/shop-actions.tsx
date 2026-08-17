"use client";

import { Check, Loader2, Pencil, Plus, Power, PowerOff, X } from "lucide-react";
import { useActionState, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ShopListItem } from "@/lib/services/shop";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import {
  createShopAction,
  decideShopRegistrationAction,
  setShopStatusAction,
  updateShopAction,
} from "./actions";

/** "Дэлгүүр нэмэх" товч + бүртгэх цонх */
export function ShopCreateButton() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          Дэлгүүр нэмэх
        </Button>
      </DialogTrigger>
      <ShopFormDialog mode="create" onDone={() => setOpen(false)} />
    </Dialog>
  );
}

/** Мөр бүрийн үйлдлүүд: засах, идэвхжүүлэх/идэвхгүй болгох */
export function ShopRowActions({ shop }: { shop: ShopListItem }) {
  const [editOpen, setEditOpen] = useState(false);

  // Хүлээгдэж буй хүсэлтэд зөвхөн Зөвшөөрөх/Татгалзах гарна
  if (shop.status === "PENDING") {
    return <RegistrationDecision shop={shop} />;
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Засах" title="Засах">
            <Pencil className="size-4" />
          </Button>
        </DialogTrigger>
        <ShopFormDialog
          mode="edit"
          shop={shop}
          onDone={() => setEditOpen(false)}
        />
      </Dialog>

      {/* Татгалзсан дэлгүүрийг дахин идэвхжүүлэх утгагүй тул нуулаа */}
      {shop.status !== "REJECTED" && <StatusToggleButton shop={shop} />}
    </div>
  );
}

/** Бүртгүүлэх хүсэлтийг шийдвэрлэх (зөвшөөрөх / татгалзах). */
function RegistrationDecision({ shop }: { shop: ShopListItem }) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  /**
   * Server action-ыг ШУУД дуудаж, хариуг нь энд боловсруулна.
   * `useActionState` + `useEffect` хослол нь effect дотор setState дуудахад
   * хүргэдэг тул (cascading render) ингэж хийв.
   */
  const decide = (decision: "APPROVE" | "REJECT", reason = "") => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", shop.id);
      formData.set("decision", decision);
      formData.set("reason", reason);

      const result = await decideShopRegistrationAction(
        INITIAL_FORM_STATE,
        formData,
      );

      if (result.ok) {
        toast.success(result.message ?? "Хадгалагдлаа.");
        setRejectOpen(false);
      } else {
        toast.error(result.error ?? "Алдаа гарлаа.");
      }
    });
  };

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Button
        type="button"
        size="sm"
        className="h-8"
        disabled={pending}
        onClick={() => decide("APPROVE")}
      >
        {pending ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          <Check className="size-3.5" />
        )}
        Зөвшөөрөх
      </Button>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="text-destructive h-8"
            disabled={pending}
          >
            <X className="size-3.5" />
            Татгалзах
          </Button>
        </DialogTrigger>

        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Хүсэлтийг татгалзах</DialogTitle>
            <DialogDescription>
              &laquo;{shop.name}&raquo; дэлгүүрийн бүртгүүлэх хүсэлтийг
              татгалзах шалтгаанаа бичнэ үү.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            action={(formData) =>
              decide("REJECT", String(formData.get("reason") ?? ""))
            }
          >
            <div className="space-y-2">
              <Label htmlFor={`reason-${shop.id}`}>Шалтгаан</Label>
              <Input
                id={`reason-${shop.id}`}
                name="reason"
                maxLength={255}
                placeholder="Ж: Бүртгэлийн мэдээлэл дутуу"
                className="h-10"
              />
            </div>

            <DialogFooter>
              <Button type="submit" variant="destructive" disabled={pending}>
                {pending && <Loader2 className="size-4 animate-spin" />}
                Татгалзах
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatusToggleButton({ shop }: { shop: ShopListItem }) {
  const [state, formAction, pending] = useActionState(
    setShopStatusAction,
    INITIAL_FORM_STATE,
  );

  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
    if (state.error) toast.error(state.error);
  }, [state]);

  const nextStatus = shop.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  const label =
    shop.status === "ACTIVE" ? "Идэвхгүй болгох" : "Идэвхжүүлэх";

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={shop.id} />
      <input type="hidden" name="status" value={nextStatus} />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        aria-label={label}
        title={label}
        disabled={pending}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : shop.status === "ACTIVE" ? (
          <PowerOff className="text-muted-foreground size-4" />
        ) : (
          <Power className="text-success size-4" />
        )}
      </Button>
    </form>
  );
}

type ShopFormDialogProps = {
  mode: "create" | "edit";
  shop?: ShopListItem;
  onDone: () => void;
};

function ShopFormDialog({ mode, shop, onDone }: ShopFormDialogProps) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createShopAction : updateShopAction,
    INITIAL_FORM_STATE,
  );

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Амжилттай хадгаллаа.");
      onDone();
    }
  }, [state, onDone]);

  const errors = state.fieldErrors ?? {};

  return (
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>
          {mode === "create" ? "Шинэ дэлгүүр бүртгэх" : "Дэлгүүр засах"}
        </DialogTitle>
        <DialogDescription>
          {mode === "create"
            ? "Дэлгүүрийн мэдээлэл болон нэвтрэх эрхийг оруулна уу."
            : "Дэлгүүрийн мэдээллийг шинэчилнэ үү."}
        </DialogDescription>
      </DialogHeader>

      <form action={formAction} className="space-y-4" noValidate>
        {mode === "edit" && shop && (
          <input type="hidden" name="id" value={shop.id} />
        )}

        {state.error && (
          <p
            role="alert"
            className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
          >
            {state.error}
          </p>
        )}

        <Field
          label="Дэлгүүрийн нэр"
          name="name"
          defaultValue={shop?.name}
          error={errors.name}
          required
          placeholder="Fashion Store"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Утас"
            name="phone"
            type="tel"
            inputMode="numeric"
            defaultValue={shop?.phone}
            error={errors.phone}
            required
            placeholder="99112233"
          />
          <Field
            label="Имэйл"
            name="email"
            type="email"
            defaultValue={shop?.email ?? ""}
            error={errors.email}
            placeholder="info@shop.mn"
          />
        </div>

        <Field
          label="Хаяг"
          name="address"
          defaultValue={shop?.address ?? ""}
          error={errors.address}
          placeholder="Сүхбаатар дүүрэг, 1-р хороо"
        />

        <Field
          label="Логоны зургийн хаяг"
          name="logoUrl"
          type="url"
          defaultValue={shop?.logoUrl ?? ""}
          error={errors.logoUrl}
          placeholder="https://..."
        />

        {mode === "create" && (
          <div className="space-y-4 rounded-lg border p-4">
            <div>
              <p className="text-sm font-medium">Нэвтрэх эрх</p>
              <p className="text-muted-foreground mt-0.5 text-xs">
                Дэлгүүр энэ бүртгэлээр системд нэвтэрнэ.
              </p>
            </div>

            <Field
              label="Хариуцагчийн нэр"
              name="ownerName"
              error={errors.ownerName}
              required
              placeholder="Болд"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Нэвтрэх имэйл"
                name="ownerEmail"
                type="email"
                error={errors.ownerEmail}
                required
                placeholder="shop@delivery.mn"
              />
              <Field
                label="Нууц үг"
                name="ownerPassword"
                type="password"
                error={errors.ownerPassword}
                required
                placeholder="Хамгийн багадаа 8 тэмдэгт"
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {mode === "create" ? "Бүртгэх" : "Хадгалах"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

type FieldProps = {
  label: string;
  name: string;
  error?: string;
  defaultValue?: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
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
        className="h-10"
        {...inputProps}
      />
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
