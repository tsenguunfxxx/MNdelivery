"use client";

import { BadgeCheck, Loader2, RotateCcw, Wallet } from "lucide-react";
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
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import { revertDriverSettlementAction, settleDriverAction } from "./actions";

/**
 * Тушаах/буцаах товчнууд.
 *
 * Тооцооны тоонуудыг ЭНД дамжуулахгүй — сервер өөрөө DB-ээс дахин бодно.
 * Client-ээс зөвхөн бодитоор тушаасан дүн болон тэмдэглэл очно.
 */

export function SettleDriverButton({
  driverId,
  month,
  suggestedAmount,
  isResettle,
}: {
  driverId: string;
  month: string;
  /** Тушаах ёстой дүн — талбарын анхдагч утга болно */
  suggestedAmount: number;
  isResettle: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await settleDriverAction(INITIAL_FORM_STATE, formData);

      if (result.ok) {
        toast.success(result.message ?? "Тэмдэглэгдлээ.");
        setError(null);
        setOpen(false);
        // Тооцооны самбарыг шинэ утгаар нь дахин зурна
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
          className={
            isResettle
              ? undefined
              : "bg-success text-success-foreground hover:bg-success/90"
          }
          variant={isResettle ? "outline" : undefined}
        >
          <BadgeCheck className="size-4" />
          {isResettle ? "Тооцоо засах" : "Тушаасан гэж тэмдэглэх"}
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Тооцоо баталгаажуулах</DialogTitle>
          <DialogDescription>
            Жолооч мөнгөө компанид тушаасныг тэмдэглэнэ. Тэмдэглэсэн он сар
            өдөр хадгалагдана.
          </DialogDescription>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <input type="hidden" name="driverId" value={driverId} />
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
            <Label htmlFor="paidAmount">Тушаасан дүн (₮)</Label>
            <Input
              id="paidAmount"
              name="paidAmount"
              type="number"
              inputMode="numeric"
              defaultValue={String(suggestedAmount)}
              className="h-10 tabular-nums"
              required
            />
            <p className="text-muted-foreground text-xs">
              Тушаах ёстой дүн урьдчилан бөглөгдсөн. Хэсэгчлэн тушаасан бол
              бодит дүнгээ оруулна уу.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="settle-note">Тэмдэглэл</Label>
            <Input
              id="settle-note"
              name="note"
              placeholder="Ж: касст бэлнээр хүлээж авав"
              maxLength={300}
              className="h-10"
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending && <Loader2 className="size-4 animate-spin" />}
              <Wallet className="size-4" />
              Тэмдэглэх
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RevertSettlementButton({
  driverId,
  month,
}: {
  driverId: string;
  month: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const run = () => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("driverId", driverId);
      formData.set("month", month);

      const result = await revertDriverSettlementAction(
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
    <Button type="button" variant="ghost" onClick={run} disabled={pending}>
      {pending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <RotateCcw className="size-4" />
      )}
      Тэмдэглэгээ буцаах
    </Button>
  );
}
