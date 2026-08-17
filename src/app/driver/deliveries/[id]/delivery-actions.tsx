"use client";

import {
  Camera,
  CheckCircle2,
  CircleAlert,
  Loader2,
  PackageCheck,
  Square,
  SquareCheckBig,
  Truck,
  Wallet,
} from "lucide-react";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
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
import type { PaymentMethod } from "@/generated/prisma/enums";
import type { DriverDeliveryDetail } from "@/lib/services/delivery";
import { cn } from "@/lib/utils";
import { formatCurrency, formatNumber } from "@/lib/utils/format";
import { compressImage } from "@/lib/utils/image";
import { PAYMENT_METHOD_LABEL } from "@/lib/utils/labels";
import { INITIAL_FORM_STATE, type FormState } from "@/lib/utils/form";
import {
  acceptDeliveryAction,
  confirmPaymentAction,
  confirmPickupAction,
  markDeliveredAction,
  markFailedAction,
  startDeliveryAction,
  togglePickupItemAction,
  uploadDeliveryProofAction,
} from "../actions";

type ServerAction = (
  prevState: FormState,
  formData: FormData,
) => Promise<FormState>;

type PaymentMethodValue = PaymentMethod;

/** Жолоочийн сонгож болох төлбөрийн төрлүүд */
const PAYMENT_METHODS: PaymentMethodValue[] = [
  "CASH",
  "QPAY",
  "BANK_TRANSFER",
  "PREPAID",
];

/**
 * Жолоочийн үндсэн үйлдлийн товч.
 * Гар утсанд эрхий хуруугаар дарахад тохиромжтой өндөр (56px).
 */
function BigActionButton({
  action,
  deliveryId,
  label,
  icon,
  variant = "primary",
  disabled,
}: {
  action: ServerAction;
  deliveryId: string;
  label: string;
  icon: React.ReactNode;
  variant?: "primary" | "success" | "outline";
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();

  const run = () => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("deliveryId", deliveryId);

      const result = await action(INITIAL_FORM_STATE, formData);

      if (result.ok) {
        if (result.message) toast.success(result.message);
      } else {
        toast.error(result.error ?? "Алдаа гарлаа.");
      }
    });
  };

  return (
    <Button
      type="button"
      onClick={run}
      disabled={pending || disabled}
      className={cn(
        "h-14 w-full text-base font-medium",
        variant === "success" &&
          "bg-success text-success-foreground hover:bg-success/90",
        variant === "outline" &&
          "border-input bg-transparent text-foreground hover:bg-accent border",
      )}
    >
      {pending ? <Loader2 className="size-5 animate-spin" /> : icon}
      {label}
    </Button>
  );
}

/** Төлвөөс хамаарсан үндсэн үйлдэл. */
export function DeliveryPrimaryAction({
  delivery,
}: {
  delivery: DriverDeliveryDetail;
}) {
  const allPickedUp = delivery.order.items.every((item) => item.pickedUp);

  switch (delivery.status) {
    case "ASSIGNED":
      return (
        <BigActionButton
          action={acceptDeliveryAction}
          deliveryId={delivery.id}
          label="ЗАХИАЛГА ХҮЛЭЭН АВАХ"
          icon={<CheckCircle2 className="size-5" />}
        />
      );

    case "ACCEPTED":
      return (
        <BigActionButton
          action={confirmPickupAction}
          deliveryId={delivery.id}
          label="БАРАА ХҮЛЭЭН АВСАН"
          icon={<PackageCheck className="size-5" />}
          disabled={!allPickedUp}
        />
      );

    case "PICKED_UP":
      return (
        <BigActionButton
          action={startDeliveryAction}
          deliveryId={delivery.id}
          label="ХҮРГЭЛТ ЭХЛҮҮЛЭХ"
          icon={<Truck className="size-5" />}
        />
      );

    case "ON_THE_WAY":
      return (
        <div className="space-y-2">
          <DeliveredButton delivery={delivery} />
          <FailDialog deliveryId={delivery.id} />
        </div>
      );

    case "DELIVERED":
      return <PaymentPanel delivery={delivery} />;

    case "COMPLETED":
      return (
        <div className="border-success/30 bg-success/10 text-success rounded-lg border px-4 py-3 text-center text-sm font-medium">
          Захиалга дууссан. Таны орлого{" "}
          {formatCurrency(delivery.driverEarning)}.
        </div>
      );

    default:
      return null;
  }
}

/**
 * Хүргэлтийн баталгаа зураг.
 *
 * Гар утасны камер шууд нээгдэнэ (`capture="environment"`). Зургийг
 * илгээхээс өмнө браузер дээр шахаж, дата хэмнэнэ.
 */
export function ProofPhotoPanel({
  delivery,
  uploadEnabled,
}: {
  delivery: DriverDeliveryDetail;
  uploadEnabled: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    startTransition(async () => {
      const compressed = await compressImage(file);

      const formData = new FormData();
      formData.set("deliveryId", delivery.id);
      formData.set("photo", compressed);

      const result = await uploadDeliveryProofAction(
        INITIAL_FORM_STATE,
        formData,
      );

      if (result.ok) toast.success(result.message ?? "Зураг хадгалагдлаа.");
      else toast.error(result.error ?? "Алдаа гарлаа.");
    });
  };

  return (
    <div className="bg-card space-y-3 rounded-xl border p-4">
      <div className="flex items-center gap-2">
        <Camera className="text-muted-foreground size-4" />
        <p className="font-medium">Хүргэлтийн баталгаа</p>
      </div>

      {delivery.proofImageUrl ? (
        <a
          href={delivery.proofImageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block overflow-hidden rounded-lg border"
        >
          {/* Cloudinary дээрх зураг — товшиход бүтэн хэмжээгээр нээгдэнэ */}
          <Image
            src={delivery.proofImageUrl}
            alt="Хүргэлтийн баталгаа зураг"
            width={800}
            height={600}
            className="h-40 w-full object-cover"
          />
        </a>
      ) : (
        <p className="text-muted-foreground text-xs">
          Хүргэсэн барааны зургийг авч хавсаргана уу.
        </p>
      )}

      {uploadEnabled ? (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={handleFile}
            className="hidden"
          />
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full"
            disabled={pending}
            onClick={() => inputRef.current?.click()}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Camera className="size-4" />
            )}
            {delivery.proofImageUrl ? "Зураг солих" : "Зураг авах"}
          </Button>
        </>
      ) : (
        <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-2 text-xs">
          Зураг хадгалах тохиргоо хийгдээгүй байна. Админд хандана уу.
        </p>
      )}
    </div>
  );
}

/**
 * Хүргэсэн гэж тэмдэглэх.
 *
 * Дээрх зургийн хэсэгт баталгаа зураг хавсаргасан байвал сануулга харагдахгүй.
 * Зураг ЗААВАЛ биш — жолооч зураггүй ч хүргэлтээ дуусгаж чадна.
 */
function DeliveredButton({ delivery }: { delivery: DriverDeliveryDetail }) {
  const [pending, startTransition] = useTransition();
  const hasProof = Boolean(delivery.proofImageUrl);

  const run = () => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("deliveryId", delivery.id);

      const result = await markDeliveredAction(INITIAL_FORM_STATE, formData);

      if (result.ok) toast.success(result.message ?? "Хүргэлт баталгаажлаа.");
      else toast.error(result.error ?? "Алдаа гарлаа.");
    });
  };

  return (
    <div className="space-y-2">
      {!hasProof && (
        <p className="text-muted-foreground bg-accent/50 rounded-lg px-3 py-2.5 text-xs">
          Дээрх хэсгээс хүргэлтийн баталгаа зургийг хавсаргавал илүү найдвартай.
          Зураггүй ч хүргэсэн гэж тэмдэглэж болно.
        </p>
      )}

      <Button
        type="button"
        onClick={run}
        disabled={pending}
        className="bg-success text-success-foreground hover:bg-success/90 h-14 w-full text-base font-medium"
      >
        {pending ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <CheckCircle2 className="size-5" />
        )}
        ХҮРГЭСЭН
      </Button>
    </div>
  );
}

/**
 * Төлбөр авах хэсэг (хүргэсний дараа).
 *
 * Төлбөрийн ТӨРЛИЙГ ЭНД жолооч сонгоно — захиалга үүсэх үед дэлгүүр
 * хэрэглэгч юугаар төлөхийг мэддэггүй. Сонгосон төрлөөс хамаарч доорх
 * талбарууд өөрчлөгдөнө.
 *
 * Бэлэн мөнгө: хүлээн авсан дүн захиалгын дүнтэй таарах ёстой — эцсийн
 * шалгалт сервер талд хийгдэнэ.
 */
function PaymentPanel({ delivery }: { delivery: DriverDeliveryDetail }) {
  const { order } = delivery;

  // Захиалга үүсэх үед сонгогдоогүй тул хамгийн түгээмэл нь анхдагч
  const [method, setMethod] = useState<PaymentMethodValue>(
    order.paymentMethod ?? "CASH",
  );

  const isCash = method === "CASH";
  const isPrepaid = method === "PREPAID" || order.paymentStatus === "PAID";
  const needsReference = method === "QPAY" || method === "BANK_TRANSFER";

  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await confirmPaymentAction(INITIAL_FORM_STATE, formData);

      if (result.ok) {
        toast.success(result.message ?? "Төлбөр баталгаажлаа.");
        setError(null);
      } else {
        setError(
          result.error ??
            result.fieldErrors?.receivedAmount ??
            "Алдаа гарлаа.",
        );
      }
    });
  };

  return (
    <form action={handleSubmit} className="space-y-3">
      <input type="hidden" name="deliveryId" value={delivery.id} />

      <div className="bg-card space-y-3 rounded-xl border p-4">
        <div className="flex items-center gap-2">
          <Wallet className="text-muted-foreground size-4" />
          <p className="font-medium">Төлбөр авах</p>
        </div>

        {error && (
          <p
            role="alert"
            className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
          >
            {error}
          </p>
        )}

        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Авах дүн</span>
          <span className="text-lg font-semibold tabular-nums">
            {formatCurrency(order.totalAmount)}
          </span>
        </div>

        {/* Төлбөрийн төрөл — жолооч хэрэглэгчээс асууж сонгоно */}
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Төлбөрийн төрөл</legend>
          <div className="grid grid-cols-2 gap-2">
            {PAYMENT_METHODS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setMethod(option)}
                aria-pressed={method === option}
                className={cn(
                  "h-12 rounded-lg border text-sm font-medium transition-colors",
                  method === option
                    ? "border-brand bg-brand/10 text-brand"
                    : "border-input hover:bg-accent",
                )}
              >
                {PAYMENT_METHOD_LABEL[option]}
              </button>
            ))}
          </div>
          {/* Сонголтыг server action руу дамжуулна */}
          <input type="hidden" name="method" value={method} />
        </fieldset>

        {isPrepaid ? (
          <p className="bg-success/10 text-success rounded-lg px-3 py-2.5 text-sm">
            Урьдчилж төлсөн — мөнгө авах шаардлагагүй.
          </p>
        ) : isCash ? (
          <div className="space-y-2">
            <Label htmlFor="receivedAmount">Хүлээн авсан дүн (₮)</Label>
            <Input
              id="receivedAmount"
              name="receivedAmount"
              type="number"
              inputMode="numeric"
              defaultValue={String(order.totalAmount)}
              className="h-12 text-base tabular-nums"
              required
            />
            <p className="text-muted-foreground text-xs">
              Захиалгын дүнтэй яг таарах ёстой.
            </p>
          </div>
        ) : null}

        {needsReference && (
          <div className="space-y-2">
            <Label htmlFor="reference">Гүйлгээний утга</Label>
            <Input
              id="reference"
              name="reference"
              placeholder="Гүйлгээний дугаар"
              className="h-12"
            />
          </div>
        )}
      </div>

      <Button
        type="submit"
        disabled={pending}
        className="bg-success text-success-foreground hover:bg-success/90 h-14 w-full text-base font-medium"
      >
        {pending ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <Wallet className="size-5" />
        )}
        ТӨЛБӨР БАТАЛГААЖУУЛАХ
      </Button>
    </form>
  );
}

/** Барааг мөрөөр нь тэмдэглэх жагсаалт. */
export function PickupChecklist({
  delivery,
}: {
  delivery: DriverDeliveryDetail;
}) {
  const editable = delivery.status === "ACCEPTED";
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const toggle = (itemId: string, next: boolean) => {
    if (!editable) return;

    setPendingItemId(itemId);

    startTransition(async () => {
      const formData = new FormData();
      formData.set("deliveryId", delivery.id);
      formData.set("itemId", itemId);
      formData.set("pickedUp", String(next));

      const result = await togglePickupItemAction(INITIAL_FORM_STATE, formData);

      setPendingItemId(null);

      if (!result.ok) toast.error(result.error ?? "Алдаа гарлаа.");
      else if (result.message) toast.success(result.message);
    });
  };

  return (
    <ul className="divide-y">
      {delivery.order.items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => toggle(item.id, !item.pickedUp)}
            disabled={!editable || pendingItemId === item.id}
            className={cn(
              "flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors",
              editable ? "hover:bg-accent" : "cursor-default",
            )}
          >
            {pendingItemId === item.id ? (
              <Loader2 className="text-muted-foreground size-5 shrink-0 animate-spin" />
            ) : item.pickedUp ? (
              <SquareCheckBig className="text-success size-5 shrink-0" />
            ) : (
              <Square className="text-muted-foreground size-5 shrink-0" />
            )}

            <span className="min-w-0 flex-1">
              <span
                className={cn(
                  "block truncate text-sm font-medium",
                  item.pickedUp && "text-muted-foreground line-through",
                )}
              >
                {item.productName}
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {formatCurrency(item.unitPrice)} × {formatNumber(item.quantity)}
              </span>
            </span>

            <span className="shrink-0 text-sm tabular-nums">
              × {formatNumber(item.quantity)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function FailDialog({ deliveryId }: { deliveryId: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await markFailedAction(INITIAL_FORM_STATE, formData);

      if (result.ok) {
        toast.success(result.message ?? "Тэмдэглэгдлээ.");
        setError(null);
        setOpen(false);
      } else {
        setError(result.error ?? result.fieldErrors?.reason ?? "Алдаа гарлаа.");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-12 w-full">
          <CircleAlert className="size-4" />
          Хүргэж чадаагүй
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Хүргэлт амжилтгүй</DialogTitle>
          <DialogDescription>
            Шалтгааныг бичихэд админ болон дэлгүүрт мэдэгдэнэ.
          </DialogDescription>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <input type="hidden" name="deliveryId" value={deliveryId} />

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
              Шалтгаан<span className="text-destructive">*</span>
            </Label>
            <textarea
              id="reason"
              name="reason"
              rows={3}
              required
              placeholder="Ж: Хэрэглэгч утсаа авахгүй байна"
              className="border-input placeholder:text-muted-foreground focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
            />
          </div>

          <DialogFooter>
            <Button
              type="submit"
              variant="destructive"
              disabled={pending}
              className="h-12 w-full"
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Тэмдэглэх
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
