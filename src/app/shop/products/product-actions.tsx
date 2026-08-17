"use client";

import {
  ImagePlus,
  Loader2,
  Package,
  Pencil,
  Plus,
  Power,
  PowerOff,
  X,
} from "lucide-react";
import Image from "next/image";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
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
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import { compressImage } from "@/lib/utils/image";
import {
  createProductAction,
  setProductStatusAction,
  updateProductAction,
  uploadProductImageAction,
} from "./actions";

/** "Бараа нэмэх" товч + бүртгэх цонх */
export function ProductCreateButton({
  uploadEnabled,
}: {
  uploadEnabled: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          Бараа нэмэх
        </Button>
      </DialogTrigger>
      <ProductFormDialog
        mode="create"
        uploadEnabled={uploadEnabled}
        onDone={() => setOpen(false)}
      />
    </Dialog>
  );
}

/** Мөр бүрийн үйлдлүүд */
export function ProductRowActions({
  product,
  uploadEnabled,
}: {
  product: ProductListItem;
  uploadEnabled: boolean;
}) {
  const [editOpen, setEditOpen] = useState(false);

  return (
    <div className="flex items-center justify-end gap-1">
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Засах" title="Засах">
            <Pencil className="size-4" />
          </Button>
        </DialogTrigger>
        <ProductFormDialog
          mode="edit"
          product={product}
          uploadEnabled={uploadEnabled}
          onDone={() => setEditOpen(false)}
        />
      </Dialog>

      <StatusToggleButton product={product} />
    </div>
  );
}

function StatusToggleButton({ product }: { product: ProductListItem }) {
  const [state, formAction, pending] = useActionState(
    setProductStatusAction,
    INITIAL_FORM_STATE,
  );

  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
    if (state.error) toast.error(state.error);
  }, [state]);

  const nextStatus = product.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  const label = product.status === "ACTIVE" ? "Идэвхгүй болгох" : "Идэвхжүүлэх";

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={product.id} />
      <input type="hidden" name="status" value={nextStatus} />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        aria-label={label}
        title={label}
        disabled={pending}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : product.status === "ACTIVE" ? (
          <PowerOff className="text-muted-foreground size-4" />
        ) : (
          <Power className="text-success size-4" />
        )}
      </Button>
    </form>
  );
}

type ProductFormDialogProps = {
  mode: "create" | "edit";
  product?: ProductListItem;
  /** Cloudinary тохиргоо бэлэн эсэх */
  uploadEnabled: boolean;
  onDone: () => void;
};

function ProductFormDialog({
  mode,
  product,
  uploadEnabled,
  onDone,
}: ProductFormDialogProps) {
  const [state, formAction, pending] = useActionState(
    mode === "create" ? createProductAction : updateProductAction,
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
          {mode === "create" ? "Шинэ бараа бүртгэх" : "Бараа засах"}
        </DialogTitle>
        <DialogDescription>
          {mode === "create"
            ? "Барааны мэдээлэл болон эхний үлдэгдлийг оруулна уу."
            : "Үлдэгдлийг «Үлдэгдэл» хэсгээс өөрчилнө."}
        </DialogDescription>
      </DialogHeader>

      <form action={formAction} className="space-y-4" noValidate>
        {mode === "edit" && product && (
          <input type="hidden" name="id" value={product.id} />
        )}

        {state.error && (
          <p
            role="alert"
            className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm"
          >
            {state.error}
          </p>
        )}

        <Field
          label="Барааны нэр"
          name="name"
          defaultValue={product?.name}
          error={errors.name}
          required
          placeholder="Nike Air Force 1"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="SKU код"
            name="sku"
            defaultValue={product?.sku}
            error={errors.sku}
            required
            placeholder="NIKE-AF1"
          />
          <Field
            label="Үнэ (₮)"
            name="price"
            type="number"
            inputMode="numeric"
            defaultValue={product ? String(product.price) : ""}
            error={errors.price}
            required
            placeholder="250000"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {mode === "create" && (
            <Field
              label="Эхний үлдэгдэл"
              name="stock"
              type="number"
              inputMode="numeric"
              defaultValue="0"
              error={errors.stock}
              required
              placeholder="15"
            />
          )}
          <Field
            label="Бага үлдэгдлийн босго"
            name="lowStockThreshold"
            type="number"
            inputMode="numeric"
            defaultValue={String(product?.lowStockThreshold ?? 5)}
            error={errors.lowStockThreshold}
            placeholder="5"
          />
        </div>

        <ProductImageField
          defaultUrl={product?.imageUrl ?? ""}
          error={errors.imageUrl}
          uploadEnabled={uploadEnabled}
        />

        <div className="space-y-2">
          <Label htmlFor="description">Тайлбар</Label>
          <textarea
            id="description"
            name="description"
            defaultValue={product?.description ?? ""}
            rows={3}
            placeholder="Барааны нэмэлт мэдээлэл"
            className="border-input placeholder:text-muted-foreground focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
          />
          {errors.description && (
            <p className="text-destructive text-xs">{errors.description}</p>
          )}
        </div>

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

/**
 * Барааны зураг — байршуулж, хаягийг нь нуугдмал талбарт хадгална.
 *
 * Зураг байршуулах нь ТУСДАА үйлдэл: эхлээд Cloudinary руу илгээж хаяг
 * авна, дараа нь форм хадгалагдах үед л бараанд холбогдоно.
 */
function ProductImageField({
  defaultUrl,
  error,
  uploadEnabled,
}: {
  defaultUrl: string;
  error?: string;
  uploadEnabled: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(defaultUrl);
  const [pending, startTransition] = useTransition();

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    startTransition(async () => {
      const compressed = await compressImage(file, 1000);

      const formData = new FormData();
      formData.set("image", compressed);

      const result = await uploadProductImageAction(
        INITIAL_FORM_STATE,
        formData,
      );

      // Амжилттай үед `message` нь зургийн хаяг байна
      if (result.ok && result.message) {
        setUrl(result.message);
        toast.success("Зураг бэлэн. Хадгалахаа мартуузай.");
      } else {
        toast.error(result.error ?? "Зураг байршуулж чадсангүй.");
      }
    });
  };

  return (
    <div className="space-y-2">
      <Label>Барааны зураг</Label>

      <div className="flex items-center gap-3">
        <span className="bg-accent flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border">
          {url ? (
            <Image
              src={url}
              alt="Барааны зураг"
              width={128}
              height={128}
              className="size-full object-cover"
            />
          ) : (
            <Package className="text-muted-foreground size-6" />
          )}
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {uploadEnabled ? (
            <>
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFile}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => inputRef.current?.click()}
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <ImagePlus className="size-4" />
                )}
                {url ? "Зураг солих" : "Зураг нэмэх"}
              </Button>

              {url && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground"
                  onClick={() => setUrl("")}
                >
                  <X className="size-4" />
                  Хасах
                </Button>
              )}
            </>
          ) : (
            <p className="text-muted-foreground text-xs">
              Зураг хадгалах тохиргоо хийгдээгүй байна.
            </p>
          )}
        </div>
      </div>

      {/* Формтой хамт илгээгдэх бодит утга */}
      <input type="hidden" name="imageUrl" value={url} />

      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
