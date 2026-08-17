import type { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";
import {
  ORDER_STATUS_COLOR,
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/lib/utils/labels";

/** Захиалгын төлвийн шошго. */
export function OrderStatusBadge({
  status,
  className,
}: {
  status: OrderStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset",
        ORDER_STATUS_COLOR[status],
        className,
      )}
    >
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}

const PAYMENT_STATUS_COLOR: Record<PaymentStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-600/20",
  PAID: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-600/20",
  REFUNDED: "bg-neutral-100 text-neutral-600 ring-neutral-500/20",
};

/** Төлбөрийн төлвийн шошго. */
export function PaymentStatusBadge({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset",
        PAYMENT_STATUS_COLOR[status],
        className,
      )}
    >
      {PAYMENT_STATUS_LABEL[status]}
    </span>
  );
}
