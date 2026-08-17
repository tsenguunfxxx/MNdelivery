"use client";

import { Loader2, Pencil, Plus, Power, PowerOff } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DeliveryPricingItem } from "@/lib/services/pricing";
import { formatCurrency } from "@/lib/utils/format";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import { LOCATION_GROUPS } from "@/lib/utils/locations";
import {
  createPricingAction,
  togglePricingAction,
  updatePricingAction,
} from "./actions";

export type ShopOption = { id: string; name: string };

const SCOPE_LABEL = {
  DEFAULT: "Нийтлэг (бүх захиалга)",
  DISTRICT: "Бүсээр (дүүрэг / сум)",
  SHOP: "Дэлгүүрээр",
} as const;

type Scope = keyof typeof SCOPE_LABEL;

/** "Дүрэм нэмэх" товч */
export function PricingCreateButton({ shops }: { shops: ShopOption[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          Дүрэм нэмэх
        </Button>
      </DialogTrigger>
      <PricingFormDialog
        mode="create"
        shops={shops}
        onDone={() => setOpen(false)}
      />
    </Dialog>
  );
}

/** Мөрийн үйлдлүүд */
export function PricingRowActions({
  pricing,
  shops,
}: {
  pricing: DeliveryPricingItem;
  shops: ShopOption[];
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    togglePricingAction,
    INITIAL_FORM_STATE,
  );

  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
    if (state.error) toast.error(state.error);
  }, [state]);

  return (
    <div className="flex items-center justify-end gap-1">
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Засах" title="Засах">
            <Pencil className="size-4" />
          </Button>
        </DialogTrigger>
        <PricingFormDialog
          mode="edit"
          pricing={pricing}
          shops={shops}
          onDone={() => setEditOpen(false)}
        />
      </Dialog>

      <form action={formAction}>
        <input type="hidden" name="id" value={pricing.id} />
        <input
          type="hidden"
          name="isActive"
          value={pricing.isActive ? "false" : "true"}
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          disabled={pending}
          aria-label={pricing.isActive ? "Унтраах" : "Идэвхжүүлэх"}
          title={pricing.isActive ? "Унтраах" : "Идэвхжүүлэх"}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : pricing.isActive ? (
            <PowerOff className="text-muted-foreground size-4" />
          ) : (
            <Power className="text-success size-4" />
          )}
        </Button>
      </form>
    </div>
  );
}

function PricingFormDialog({
  mode,
  pricing,
  shops,
  onDone,
}: {
  mode: "create" | "edit";
  pricing?: DeliveryPricingItem;
  shops: ShopOption[];
  onDone: () => void;
}) {
  const [scope, setScope] = useState<Scope>(pricing?.scope ?? "DEFAULT");
  const [baseFee, setBaseFee] = useState(String(pricing?.baseFee ?? 5000));
  const [driverFee, setDriverFee] = useState(
    String(pricing?.driverFee ?? 1000),
  );

  const [state, formAction, pending] = useActionState(
    mode === "create" ? createPricingAction : updatePricingAction,
    INITIAL_FORM_STATE,
  );

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Хадгаллаа.");
      onDone();
    }
  }, [state, onDone]);

  const errors = state.fieldErrors ?? {};
  const companyFee =
    (Number.parseInt(baseFee, 10) || 0) - (Number.parseInt(driverFee, 10) || 0);

  return (
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>
          {mode === "create" ? "Шинэ үнийн дүрэм" : "Үнийн дүрэм засах"}
        </DialogTitle>
        <DialogDescription>
          Хүргэлтийн үнэ болон жолоочийн хувийг тогтооно. Эрэмбэ өндөр дүрэм
          эхэлж сонгогдоно.
        </DialogDescription>
      </DialogHeader>

      <form action={formAction} className="space-y-4" noValidate>
        {mode === "edit" && pricing && (
          <input type="hidden" name="id" value={pricing.id} />
        )}
        <input type="hidden" name="scope" value={scope} />

        {state.error && (
          <p
            role="alert"
            className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
          >
            {state.error}
          </p>
        )}

        <div className="space-y-2">
          <Label htmlFor="name">
            Дүрмийн нэр<span className="text-destructive">*</span>
          </Label>
          <Input
            id="name"
            name="name"
            defaultValue={pricing?.name}
            placeholder="Улаанбаатар — үндсэн тариф"
            className="h-10"
            aria-invalid={Boolean(errors.name)}
          />
          {errors.name && (
            <p className="text-destructive text-xs">{errors.name}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="scope-select">Хамрах хүрээ</Label>
          <Select
            value={scope}
            onValueChange={(value) => setScope(value as Scope)}
          >
            <SelectTrigger id="scope-select" className="h-10 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(SCOPE_LABEL) as Scope[]).map((option) => (
                <SelectItem key={option} value={option}>
                  {SCOPE_LABEL[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {scope === "DISTRICT" && (
          <div className="space-y-2">
            <Label htmlFor="district-select">
              Хүргэх бүс<span className="text-destructive">*</span>
            </Label>
            {/* 339 сонголт тул Radix биш жирийн select (type-ahead ажиллана) */}
            <select
              id="district-select"
              name="district"
              defaultValue={pricing?.district ?? ""}
              className="border-input bg-background focus-visible:ring-ring/50 h-10 w-full rounded-lg border px-3 text-sm outline-none focus-visible:ring-[3px]"
            >
              <option value="">Дүүрэг / сум сонгох</option>
              {LOCATION_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {errors.district && (
              <p className="text-destructive text-xs">{errors.district}</p>
            )}
          </div>
        )}

        {scope === "SHOP" && (
          <div className="space-y-2">
            <Label htmlFor="shop-select">
              Дэлгүүр<span className="text-destructive">*</span>
            </Label>
            <Select name="shopId" defaultValue={pricing?.shopId ?? ""}>
              <SelectTrigger id="shop-select" className="h-10 w-full">
                <SelectValue placeholder="Дэлгүүр сонгох" />
              </SelectTrigger>
              <SelectContent>
                {shops.map((shop) => (
                  <SelectItem key={shop.id} value={shop.id}>
                    {shop.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.shopId && (
              <p className="text-destructive text-xs">{errors.shopId}</p>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="baseFee">
              Хүргэлтийн үнэ (₮)<span className="text-destructive">*</span>
            </Label>
            <Input
              id="baseFee"
              name="baseFee"
              type="number"
              inputMode="numeric"
              value={baseFee}
              onChange={(event) => setBaseFee(event.target.value)}
              className="h-10"
              aria-invalid={Boolean(errors.baseFee)}
            />
            {errors.baseFee && (
              <p className="text-destructive text-xs">{errors.baseFee}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="driverFee">
              Жолоочийн хувь (₮)<span className="text-destructive">*</span>
            </Label>
            <Input
              id="driverFee"
              name="driverFee"
              type="number"
              inputMode="numeric"
              value={driverFee}
              onChange={(event) => setDriverFee(event.target.value)}
              className="h-10"
              aria-invalid={Boolean(errors.driverFee)}
            />
            {errors.driverFee && (
              <p className="text-destructive text-xs">{errors.driverFee}</p>
            )}
          </div>
        </div>

        <div className="bg-accent/50 flex items-center justify-between rounded-lg px-4 py-3 text-sm">
          <span className="text-muted-foreground">Компанийн орлого</span>
          <span className="font-medium tabular-nums">
            {formatCurrency(companyFee)}
          </span>
        </div>

        <div className="space-y-2">
          <Label htmlFor="priority">Эрэмбэ</Label>
          <Input
            id="priority"
            name="priority"
            type="number"
            inputMode="numeric"
            defaultValue={String(
              pricing?.priority ??
                (scope === "SHOP" ? 300 : scope === "DISTRICT" ? 200 : 100),
            )}
            className="h-10"
          />
          <p className="text-muted-foreground text-xs">
            Санал болгох: нийтлэг 100 · бүс 200 · дэлгүүр 300
          </p>
        </div>

        <DialogFooter>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            {mode === "create" ? "Нэмэх" : "Хадгалах"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
