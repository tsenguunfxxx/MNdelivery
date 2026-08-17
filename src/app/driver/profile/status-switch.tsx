"use client";

import { Loader2 } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import type { DriverStatus } from "@/generated/prisma/enums";
import { cn } from "@/lib/utils";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import { DRIVER_STATUS_LABEL } from "@/lib/utils/labels";
import { updateOwnStatusAction } from "./actions";

/** Жолооч өөрөө сонгож болох төлвүүд (INACTIVE зөвхөн админд) */
const SELECTABLE: DriverStatus[] = ["AVAILABLE", "BUSY", "OFFLINE"];

export function DriverStatusSwitch({ current }: { current: DriverStatus }) {
  const [pending, startTransition] = useTransition();

  const change = (status: DriverStatus) => {
    if (status === current) return;

    startTransition(async () => {
      const formData = new FormData();
      formData.set("status", status);

      const result = await updateOwnStatusAction(INITIAL_FORM_STATE, formData);

      if (result.ok) toast.success(result.message ?? "Хадгаллаа.");
      else toast.error(result.error ?? "Алдаа гарлаа.");
    });
  };

  if (current === "INACTIVE") {
    return (
      <p className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-4 py-3 text-sm">
        Таны бүртгэл идэвхгүй байна. Админд хандана уу.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      {SELECTABLE.map((status) => (
        <button
          key={status}
          type="button"
          onClick={() => change(status)}
          disabled={pending}
          className={cn(
            "flex h-12 items-center justify-center gap-1.5 rounded-lg border text-sm transition-colors",
            current === status
              ? "border-primary bg-primary text-primary-foreground font-medium"
              : "border-input hover:bg-accent",
          )}
        >
          {pending && current !== status && (
            <Loader2 className="size-3.5 animate-spin" />
          )}
          {DRIVER_STATUS_LABEL[status]}
        </button>
      ))}
    </div>
  );
}
