"use client";

import { BadgeCheck, Loader2, RotateCcw, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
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
import { formatCurrency } from "@/lib/utils/format";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import { revertShopSettlementAction, settleShopAction } from "./actions";

/**
 * Мөр бүрийн үйлдэл: шилжүүлэг тэмдэглэх / буцаах.
 *
 * Борлуулалтын дүнг server action руу дамжуулахгүй — зөвхөн харуулах
 * зорилгоор `salesAmount`-ыг авна. Сервер өөрөө DB-ээс дахин бодно.
 */
export function ShopSettlementActions({
  shopId,
  shopName,
  month,
  salesAmount,
  isSettled,
}: {
  shopId: string;
  shopName: string;
  month: string;
  salesAmount: number;
  isSettled: boolean;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      {isSettled && <RevertButton shopId={shopId} month={month} />}
      <SettleDialog
        shopId={shopId}
        shopName={shopName}
        month={month}
        salesAmount={salesAmount}
        isSettled={isSettled}
      />
    </div>
  );
}

function SettleDialog({
  shopId,
  shopName,
  month,
  salesAmount,
  isSettled,
}: {
  shopId: string;
  shopName: string;
  month: string;
  salesAmount: number;
  isSettled: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await settleShopAction(INITIAL_FORM_STATE, formData);

      if (result.ok) {
        toast.success(result.message ?? "Тэмдэглэгдлээ.");
        setError(null);
        setOpen(false);
        // Хүснэгт болон түүхийг шинэ утгаар нь дахин зурна
        router.refresh();
      } else {
        setError(
          result.error ?? result.fieldErrors?.paidAmount ?? "Алдаа гарлаа.",
        );
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant={isSettled ? "ghost" : "default"}
          className={
            isSettled
              ? undefined
              : "bg-success text-success-foreground hover:bg-success/90"
          }
        >
          <BadgeCheck className="size-4" />
          {isSettled ? "Засах" : "Тушаасан"}
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{shopName} — шилжүүлэг</DialogTitle>
          <DialogDescription>
            Дэлгүүрт мөнгө шилжүүлснийг тэмдэглэнэ. Дүн болон он сар өдөр
            хадгалагдана.
          </DialogDescription>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <input type="hidden" name="shopId" value={shopId} />
          <input type="hidden" name="month" value={month} />

          {error && (
            <p
              role="alert"
              className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
            >
              {error}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="paidAmount">Шилжүүлсэн дүн (₮)</Label>
            <Input
              id="paidAmount"
              name="paidAmount"
              type="number"
              inputMode="numeric"
              defaultValue={String(salesAmount)}
              className="h-10 tabular-nums"
              required
            />
            <p className="text-muted-foreground text-xs">
              Барааны борлуулалт: {formatCurrency(salesAmount)}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reference">Гүйлгээний утга</Label>
            <Input
              id="reference"
              name="reference"
              placeholder="Ж: 8 сарын тооцоо"
              maxLength={100}
              className="h-10"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="shop-settle-note">Тэмдэглэл</Label>
            <Input
              id="shop-settle-note"
              name="note"
              maxLength={300}
              className="h-10"
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              Тэмдэглэх
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RevertButton({ shopId, month }: { shopId: string; month: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const run = () => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("shopId", shopId);
      formData.set("month", month);

      const result = await revertShopSettlementAction(
        INITIAL_FORM_STATE,
        formData,
      );

      if (result.ok) {
        toast.success(result.message ?? "Буцаагдлаа.");
        router.refresh();
      } else {
        toast.error(result.error ?? "Алдаа гарлаа.");
      }
    });
  };

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      onClick={run}
      disabled={pending}
      title="Тэмдэглэгээг буцаах"
      aria-label="Тэмдэглэгээг буцаах"
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <RotateCcw className="size-4" />
      )}
    </Button>
  );
}
