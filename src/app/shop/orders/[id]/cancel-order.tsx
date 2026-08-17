"use client";

import { Loader2, XCircle } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import { cancelOrderAction } from "../actions";

/** Захиалга цуцлах товч — шалтгаан заавал бичнэ. */
export function CancelOrderButton({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Цонхыг хаах шийдвэрийг үр дүн ирсний ДАРАА шууд гаргана
  // (useEffect дотор setState дуудахаас зайлсхийв)
  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await cancelOrderAction(INITIAL_FORM_STATE, formData);

      if (result.ok) {
        toast.success(result.message ?? "Захиалга цуцлагдлаа.");
        setError(null);
        setOpen(false);
      } else {
        setError(
          result.error ??
            result.fieldErrors?.reason ??
            "Алдаа гарлаа. Дахин оролдоно уу.",
        );
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full">
          <XCircle className="size-4" />
          Захиалга цуцлах
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Захиалга цуцлах</DialogTitle>
          <DialogDescription>
            Цуцалсан захиалгын барааны үлдэгдэл автоматаар буцаагдана. Энэ
            үйлдлийг буцаах боломжгүй.
          </DialogDescription>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <input type="hidden" name="orderId" value={orderId} />

          {error && (
            <p
              role="alert"
              className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
            >
              {error}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="reason">
              Цуцлах шалтгаан<span className="text-destructive">*</span>
            </Label>
            <textarea
              id="reason"
              name="reason"
              rows={3}
              required
              placeholder="Ж: Хэрэглэгч татгалзсан"
              className="border-input placeholder:text-muted-foreground focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
            />
          </div>

          <DialogFooter>
            <Button
              type="submit"
              variant="destructive"
              disabled={pending}
              className="w-full"
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Цуцлах
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
