"use client";

import { Loader2, MoreHorizontal, Pencil, Plus } from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DriverStatus } from "@/generated/prisma/enums";
import type { DriverListItem } from "@/lib/services/driver";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import { DRIVER_STATUS_LABEL, VEHICLE_TYPE_LABEL } from "@/lib/utils/labels";
import {
  createDriverAction,
  setDriverStatusAction,
  updateDriverAction,
} from "./actions";

const STATUS_OPTIONS: DriverStatus[] = [
  "AVAILABLE",
  "BUSY",
  "OFFLINE",
  "INACTIVE",
];

const VEHICLE_OPTIONS = Object.keys(VEHICLE_TYPE_LABEL) as Array<
  keyof typeof VEHICLE_TYPE_LABEL
>;

/** "Жолооч нэмэх" товч + бүртгэх цонх */
export function DriverCreateButton() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          Жолооч нэмэх
        </Button>
      </DialogTrigger>
      <DriverFormDialog mode="create" onDone={() => setOpen(false)} />
    </Dialog>
  );
}

/** Мөр бүрийн үйлдлүүд: засах, төлөв солих */
export function DriverRowActions({ driver }: { driver: DriverListItem }) {
  const [editOpen, setEditOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const changeStatus = (status: DriverStatus) => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", driver.id);
      formData.set("status", status);

      const result = await setDriverStatusAction(INITIAL_FORM_STATE, formData);

      if (result.ok) toast.success(result.message ?? "Хадгаллаа.");
      else toast.error(result.error ?? "Алдаа гарлаа.");
    });
  };

  return (
    <div className="flex items-center justify-end gap-1">
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Засах" title="Засах">
            <Pencil className="size-4" />
          </Button>
        </DialogTrigger>
        <DriverFormDialog
          mode="edit"
          driver={driver}
          onDone={() => setEditOpen(false)}
        />
      </Dialog>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Төлөв солих"
            disabled={pending}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <MoreHorizontal className="size-4" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel>Төлөв солих</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {STATUS_OPTIONS.map((status) => (
            <DropdownMenuItem
              key={status}
              disabled={status === driver.status}
              onSelect={() => changeStatus(status)}
            >
              {DRIVER_STATUS_LABEL[status]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

type DriverFormDialogProps = {
  mode: "create" | "edit";
  driver?: DriverListItem;
  onDone: () => void;
};

function DriverFormDialog({ mode, driver, onDone }: DriverFormDialogProps) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createDriverAction : updateDriverAction,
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
          {mode === "create" ? "Шинэ жолооч бүртгэх" : "Жолооч засах"}
        </DialogTitle>
        <DialogDescription>
          {mode === "create"
            ? "Жолоочийн мэдээлэл болон нэвтрэх эрхийг оруулна уу."
            : "Жолоочийн мэдээллийг шинэчилнэ үү."}
        </DialogDescription>
      </DialogHeader>

      <form action={formAction} className="space-y-4" noValidate>
        {mode === "edit" && driver && (
          <input type="hidden" name="id" value={driver.id} />
        )}

        {state.error && (
          <p
            role="alert"
            className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
          >
            {state.error}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Нэр"
            name="name"
            defaultValue={driver?.name}
            error={errors.name}
            required
            placeholder="Болд"
          />
          <Field
            label="Утас"
            name="phone"
            type="tel"
            inputMode="numeric"
            defaultValue={driver?.phone}
            error={errors.phone}
            required
            placeholder="99112233"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="vehicleType">
              Тээврийн хэрэгсэл<span className="text-destructive">*</span>
            </Label>
            <Select
              name="vehicleType"
              defaultValue={driver?.vehicleType ?? "MOTORCYCLE"}
            >
              <SelectTrigger id="vehicleType" className="h-10 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VEHICLE_OPTIONS.map((type) => (
                  <SelectItem key={type} value={type}>
                    {VEHICLE_TYPE_LABEL[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.vehicleType && (
              <p className="text-destructive text-xs">{errors.vehicleType}</p>
            )}
          </div>

          <Field
            label="Улсын дугаар"
            name="vehicleNumber"
            defaultValue={driver?.vehicleNumber ?? ""}
            error={errors.vehicleNumber}
            placeholder="1234 УБА"
          />
        </div>

        {mode === "create" && (
          <div className="space-y-4 rounded-lg border p-4">
            <div>
              <p className="text-sm font-medium">Нэвтрэх эрх</p>
              <p className="text-muted-foreground mt-0.5 text-xs">
                Жолооч энэ бүртгэлээр гар утаснаасаа нэвтэрнэ.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Нэвтрэх имэйл"
                name="email"
                type="email"
                error={errors.email}
                required
                placeholder="driver@delivery.mn"
              />
              <Field
                label="Нууц үг"
                name="password"
                type="password"
                error={errors.password}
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
