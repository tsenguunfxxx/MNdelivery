"use client";

import { Loader2, Minus, Plus, SlidersHorizontal } from "lucide-react";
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
import type { ProductListItem } from "@/lib/services/product";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/utils/format";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import type { StockAdjustMode } from "@/lib/validations/product";
import { adjustStockAction } from "./actions";

const MODE_LABEL: Record<StockAdjustMode, string> = {
  INCREASE: "Нэмэх",
  DECREASE: "Хасах",
  SET: "Тохируулах",
};

/** Мөр бүрийн «Үлдэгдэл өөрчлөх» товч. */
export function StockAdjustButton({ product }: { product: ProductListItem }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-9">
          <SlidersHorizontal className="size-4" />
          Өөрчлөх
        </Button>
      </DialogTrigger>
      <StockAdjustDialog product={product} onDone={() => setOpen(false)} />
    </Dialog>
  );
}

function StockAdjustDialog({
  product,
  onDone,
}: {
  product: ProductListItem;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<StockAdjustMode>("INCREASE");
  const [state, formAction, pending] = useActionState(
    adjustStockAction,
    INITIAL_FORM_STATE,
  );

  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Үлдэгдэл шинэчлэгдлээ.");
      onDone();
    }
  }, [state, onDone]);

  const errors = state.fieldErrors ?? {};

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Үлдэгдэл өөрчлөх</DialogTitle>
        <DialogDescription>
          {product.name} · одоогийн үлдэгдэл{" "}
          <span className="text-foreground font-medium tabular-nums">
            {formatNumber(product.stock)} ш
          </span>
        </DialogDescription>
      </DialogHeader>

      <form action={formAction} className="space-y-4" noValidate>
        <input type="hidden" name="productId" value={product.id} />
        <input type="hidden" name="mode" value={mode} />

        {state.error && (
          <p
            role="alert"
            className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
          >
            {state.error}
          </p>
        )}

        {/* Горим сонгох */}
        <div className="grid grid-cols-3 gap-2">
          {(["INCREASE", "DECREASE", "SET"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setMode(option)}
              className={cn(
                "flex h-10 items-center justify-center gap-1.5 rounded-lg border text-sm transition-colors",
                mode === option
                  ? "border-primary bg-primary text-primary-foreground font-medium"
                  : "border-input hover:bg-accent",
              )}
            >
              {option === "INCREASE" && <Plus className="size-3.5" />}
              {option === "DECREASE" && <Minus className="size-3.5" />}
              {MODE_LABEL[option]}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <Label htmlFor="quantity">
            {mode === "SET" ? "Шинэ үлдэгдэл" : "Тоо ширхэг"}
            <span className="text-destructive">*</span>
          </Label>
          <Input
            id="quantity"
            name="quantity"
            type="number"
            inputMode="numeric"
            min={0}
            defaultValue=""
            placeholder={mode === "SET" ? String(product.stock) : "10"}
            aria-invalid={Boolean(errors.quantity)}
            className="h-10"
            required
          />
          {errors.quantity && (
            <p className="text-destructive text-xs">{errors.quantity}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="reason">Шалтгаан</Label>
          <Input
            id="reason"
            name="reason"
            placeholder="Ж: Шинэ бараа орж ирсэн"
            className="h-10"
          />
          <p className="text-muted-foreground text-xs">
            Өөрчлөлт бүр түүхэнд бүртгэгдэнэ.
          </p>
        </div>

        <DialogFooter>
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="size-4 animate-spin" />}
            Хадгалах
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
