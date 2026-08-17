"use client";

import { Loader2, UserCheck, Wallet, XCircle } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import type { AssignableDriver } from "@/lib/services/delivery";
import { cn } from "@/lib/utils";
import { formatCurrency, formatNumber, formatPhone } from "@/lib/utils/format";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import {
  DRIVER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  VEHICLE_TYPE_LABEL,
} from "@/lib/utils/labels";
import {
  adminCancelOrderAction,
  adminConfirmPaymentAction,
  assignDriverAction,
} from "../actions";

/** Админ гараар баталгаажуулахад сонгох төлбөрийн төрлүүд */
const PAYMENT_METHODS = ["CASH", "QPAY", "BANK_TRANSFER", "PREPAID"] as const;

type AssignPanelProps = {
  orderId: string;
  drivers: AssignableDriver[];
  /** Одоо оноогдсон жолоочийн ID (дахин оноох үед) */
  currentDriverId?: string | null;
  /** Дахин оноох боломжтой эсэх (жолооч хүлээж авахаас өмнө) */
  canAssign: boolean;
  canCancel: boolean;
  /** Хүргэгдсэн боловч төлбөр баталгаажаагүй үед */
  canConfirmPayment: boolean;
  totalAmount: number;
};

/** Админы үйлдлийн самбар: жолооч оноох, захиалга цуцлах. */
export function OrderAssignPanel({
  orderId,
  drivers,
  currentDriverId,
  canAssign,
  canCancel,
  canConfirmPayment,
  totalAmount,
}: AssignPanelProps) {
  if (!canAssign && !canCancel && !canConfirmPayment) return null;

  return (
    <Card className="gap-3 p-5">
      <p className="text-sm font-medium">Үйлдэл</p>

      {canAssign && (
        <AssignDialog
          orderId={orderId}
          drivers={drivers}
          currentDriverId={currentDriverId}
        />
      )}

      {canConfirmPayment && (
        <ConfirmPaymentDialog orderId={orderId} totalAmount={totalAmount} />
      )}

      {canCancel && <CancelDialog orderId={orderId} />}
    </Card>
  );
}

/** Админ талаас төлбөр баталгаажуулах (банкны шилжүүлэг гэх мэт). */
function ConfirmPaymentDialog({
  orderId,
  totalAmount,
}: {
  orderId: string;
  totalAmount: number;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await adminConfirmPaymentAction(
        INITIAL_FORM_STATE,
        formData,
      );

      if (result.ok) {
        toast.success(result.message ?? "Баталгаажлаа.");
        setError(null);
        setOpen(false);
      } else {
        setError(result.error ?? "Алдаа гарлаа.");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-success text-success-foreground hover:bg-success/90 w-full">
          <Wallet className="size-4" />
          Төлбөр баталгаажуулах
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Төлбөр баталгаажуулах</DialogTitle>
          <DialogDescription>
            Баталгаажсаны дараа захиалга дуусна.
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

          {/* Төлбөрийн төрөл нь хүргэлтийн үед тодорхойлогддог тул ЭНД сонгоно */}
          <div className="space-y-2">
            <Label htmlFor="method">Төлбөрийн төрөл</Label>
            <select
              id="method"
              name="method"
              defaultValue="BANK_TRANSFER"
              className="border-input bg-background focus-visible:ring-ring/50 h-10 w-full rounded-lg border px-3 text-sm outline-none focus-visible:ring-[3px]"
            >
              {PAYMENT_METHODS.map((option) => (
                <option key={option} value={option}>
                  {PAYMENT_METHOD_LABEL[option]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="receivedAmount">Хүлээн авсан дүн (₮)</Label>
            <Input
              id="receivedAmount"
              name="receivedAmount"
              type="number"
              inputMode="numeric"
              defaultValue={String(totalAmount)}
              className="h-10 tabular-nums"
            />
            <p className="text-muted-foreground text-xs">
              Захиалгын дүн: {formatCurrency(totalAmount)}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reference">Гүйлгээний утга</Label>
            <Input
              id="reference"
              name="reference"
              placeholder="Гүйлгээний дугаар"
              className="h-10"
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending} className="w-full">
              {pending && <Loader2 className="size-4 animate-spin" />}
              Баталгаажуулах
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AssignDialog({
  orderId,
  drivers,
  currentDriverId,
}: {
  orderId: string;
  drivers: AssignableDriver[];
  currentDriverId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(
    currentDriverId ?? null,
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    if (!selected) {
      setError("Жолооч сонгоно уу.");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.set("orderId", orderId);
      formData.set("driverId", selected);

      const result = await assignDriverAction(INITIAL_FORM_STATE, formData);

      if (result.ok) {
        toast.success(result.message ?? "Оноогдлоо.");
        setError(null);
        setOpen(false);
      } else {
        setError(result.error ?? "Алдаа гарлаа.");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full">
          <UserCheck className="size-4" />
          {currentDriverId ? "Жолооч солих" : "Жолоочид оноох"}
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Жолоочид оноох</DialogTitle>
          <DialogDescription>
            Ачаалал багатай, сул жолоочийг сонгоно уу.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <p
            role="alert"
            className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
          >
            {error}
          </p>
        )}

        {drivers.length === 0 ? (
          <p className="text-muted-foreground py-6 text-center text-sm">
            Идэвхтэй жолооч алга. Эхлээд жолооч бүртгэнэ үү.
          </p>
        ) : (
          <ul className="space-y-2">
            {drivers.map((driver) => (
              <li key={driver.id}>
                <button
                  type="button"
                  onClick={() => setSelected(driver.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors",
                    selected === driver.id
                      ? "border-brand bg-brand/5"
                      : "border-input hover:bg-accent",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {driver.name}
                      {driver.id === currentDriverId && (
                        <span className="text-muted-foreground ml-2 text-xs font-normal">
                          (одоогийн)
                        </span>
                      )}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {VEHICLE_TYPE_LABEL[driver.vehicleType]} ·{" "}
                      {formatPhone(driver.phone)}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <Label className="text-muted-foreground text-xs">
                      {DRIVER_STATUS_LABEL[driver.status]}
                    </Label>
                    <p className="text-xs tabular-nums">
                      {formatNumber(driver.activeDeliveries)} хүргэлт
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <Button
            type="button"
            onClick={submit}
            disabled={pending || drivers.length === 0}
            className="w-full"
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            Оноох
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CancelDialog({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await adminCancelOrderAction(INITIAL_FORM_STATE, formData);

      if (result.ok) {
        toast.success(result.message ?? "Цуцлагдлаа.");
        setError(null);
        setOpen(false);
      } else {
        setError(
          result.error ?? result.fieldErrors?.reason ?? "Алдаа гарлаа.",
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
            Барааны үлдэгдэл автоматаар буцаагдана.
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
