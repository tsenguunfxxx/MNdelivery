"use client";

import {
  Loader2,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { formatCurrency, formatNumber } from "@/lib/utils/format";
import { LOCATION_GROUPS } from "@/lib/utils/locations";
import { createOrderAction, type CreateOrderState } from "../actions";

type ProductOption = {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
  imageUrl: string | null;
};

type SelectedItem = ProductOption & { quantity: number };

const INITIAL_STATE: CreateOrderState = {};

export function OrderForm({
  products,
  feeByDistrict,
  fallbackFee,
}: {
  products: ProductOption[];
  feeByDistrict: Record<string, number>;
  fallbackFee: number;
}) {
  const router = useRouter();

  const [items, setItems] = useState<SelectedItem[]>([]);
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState<string>("");

  const [state, formAction, pending] = useActionState(
    createOrderAction,
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.ok && state.orderId) {
      toast.success(state.message ?? "Захиалга үүслээ.");
      router.push(`/shop/orders/${state.orderId}`);
    }
  }, [state, router]);

  // ── Тооцоолол ───────────────────────────────────────────────
  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  const deliveryFee = district
    ? (feeByDistrict[district] ?? fallbackFee)
    : fallbackFee;
  const totalAmount = subtotal + deliveryFee;

  const filteredProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    const selectedIds = new Set(items.map((item) => item.id));

    return products
      .filter((product) => !selectedIds.has(product.id))
      .filter(
        (product) =>
          !keyword ||
          product.name.toLowerCase().includes(keyword) ||
          product.sku.toLowerCase().includes(keyword),
      )
      .slice(0, 8);
  }, [products, items, search]);

  const addItem = (product: ProductOption) => {
    setItems((current) => [...current, { ...product, quantity: 1 }]);
    setSearch("");
  };

  const changeQuantity = (id: string, delta: number) => {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              // Үлдэгдлээс хэтрэхгүй, 1-ээс багасахгүй
              quantity: Math.min(
                item.stock,
                Math.max(1, item.quantity + delta),
              ),
            }
          : item,
      ),
    );
  };

  const removeItem = (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  };

  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-3">
      {/* Сервер рүү илгээх барааны жагсаалт */}
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(
          items.map((item) => ({
            productId: item.id,
            quantity: item.quantity,
          })),
        )}
      />

      <div className="space-y-4 lg:col-span-2">
        {state.error && (
          <p
            role="alert"
            className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-4 py-3 text-sm"
          >
            {state.error}
          </p>
        )}

        {/* Хэрэглэгчийн мэдээлэл */}
        <Card className="gap-0 p-0">
          <SectionHeader
            title="Хэрэглэгчийн мэдээлэл"
            hint="Утсаар нь хэрэглэгч давхардахгүйгээр бүртгэгдэнэ"
          />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field
              label="Нэр"
              name="customerName"
              error={errors.customerName}
              required
              placeholder="Бат"
            />
            <Field
              label="Утас"
              name="customerPhone"
              type="tel"
              inputMode="numeric"
              error={errors.customerPhone}
              required
              placeholder="99112233"
            />
          </div>
        </Card>

        {/* Хүргэлтийн хаяг */}
        <Card className="gap-0 p-0">
          <SectionHeader title="Хүргэлтийн хаяг" />
          <div className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {/*
                339 сонголт (9 дүүрэг + 330 сум) тул Radix биш ЖИРИЙН select.
                Хөтчийн өөрийн жагсаалт нь үсэг бичихэд шууд үсрэх (type-ahead)
                боломжтой, гар утсан дээр төрөлх сонгогч болж нээгддэг —
                урт жагсаалтад энэ нь хамаагүй хурдан.
              */}
              <div className="space-y-2">
                <Label htmlFor="district">
                  Хүргэх бүс<span className="text-destructive">*</span>
                </Label>
                <select
                  id="district"
                  name="district"
                  value={district}
                  onChange={(event) => setDistrict(event.target.value)}
                  aria-invalid={Boolean(errors.district)}
                  required
                  className="border-input bg-background focus-visible:ring-ring/50 h-10 w-full rounded-lg border px-3 text-sm outline-none focus-visible:ring-[3px]"
                >
                  <option value="">Дүүрэг / сум сонгох</option>
                  {LOCATION_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {errors.district && (
                  <p className="text-destructive text-xs">{errors.district}</p>
                )}
              </div>

              <Field
                label="Хороо / баг"
                name="khoroo"
                error={errors.khoroo}
                required
                placeholder="26-р хороо"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Байр"
                name="building"
                error={errors.building}
                required
                placeholder="15-р байр"
              />
              <Field
                label="Тоот"
                name="apartment"
                error={errors.apartment}
                required
                placeholder="24"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="additionalInfo">Нэмэлт мэдээлэл</Label>
              <textarea
                id="additionalInfo"
                name="additionalInfo"
                rows={2}
                placeholder="Орцны код, чиглүүлэг гэх мэт"
                className="border-input placeholder:text-muted-foreground focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
              />
            </div>
          </div>
        </Card>

        {/* Бараа сонгох */}
        <Card className="gap-0 p-0">
          <SectionHeader
            title="Бараа сонгох"
            hint={`${formatNumber(products.length)} бараа боломжтой`}
          />

          <div className="space-y-4 p-5">
            <div className="relative">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Барааны нэр эсвэл SKU кодоор хайх"
                className="h-10 pl-9"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="text-muted-foreground hover:text-foreground absolute top-1/2 right-3 -translate-y-1/2"
                  aria-label="Цэвэрлэх"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>

            {/* Хайлтын үр дүн */}
            {search && (
              <ul className="divide-y rounded-lg border">
                {filteredProducts.length === 0 ? (
                  <li className="text-muted-foreground px-4 py-3 text-sm">
                    Бараа олдсонгүй.
                  </li>
                ) : (
                  filteredProducts.map((product) => (
                    <li key={product.id}>
                      <button
                        type="button"
                        onClick={() => addItem(product)}
                        className="hover:bg-accent flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm transition-colors"
                      >
                        <span className="bg-accent text-muted-foreground flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg">
                          {product.imageUrl ? (
                            <Image
                              src={product.imageUrl}
                              alt={product.name}
                              width={72}
                              height={72}
                              className="size-full object-cover"
                            />
                          ) : (
                            <Package className="size-4" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">
                            {product.name}
                          </span>
                          <span className="text-muted-foreground font-mono text-xs">
                            {product.sku} · үлдэгдэл{" "}
                            {formatNumber(product.stock)}
                          </span>
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {formatCurrency(product.price)}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            )}

            {/* Сонгосон бараанууд */}
            {items.length === 0 ? (
              <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm">
                Бараа сонгоогүй байна. Дээрх хайлтаас сонгоно уу.
              </p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {item.name}
                      </p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {formatCurrency(item.price)} · үлдэгдэл{" "}
                        {formatNumber(item.stock)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center rounded-lg border">
                        <button
                          type="button"
                          onClick={() => changeQuantity(item.id, -1)}
                          disabled={item.quantity <= 1}
                          className="hover:bg-accent flex size-8 items-center justify-center rounded-l-lg disabled:opacity-40"
                          aria-label="Хасах"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-10 text-center text-sm tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => changeQuantity(item.id, 1)}
                          disabled={item.quantity >= item.stock}
                          className="hover:bg-accent flex size-8 items-center justify-center rounded-r-lg disabled:opacity-40"
                          aria-label="Нэмэх"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>

                      <span className="w-28 text-right text-sm font-medium tabular-nums">
                        {formatCurrency(item.price * item.quantity)}
                      </span>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="text-muted-foreground hover:text-destructive p-1"
                        aria-label="Устгах"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      {/* Захиалгын нэгтгэл */}
      <div className="lg:sticky lg:top-20 lg:self-start">
        <Card className="gap-0 p-0">
          <SectionHeader title="Захиалгын нэгтгэл" />

          <div className="space-y-4 p-5">
            <div className="space-y-2">
              <Label htmlFor="note">Захиалгын тэмдэглэл</Label>
              <textarea
                id="note"
                name="note"
                rows={2}
                placeholder="Жолоочид өгөх мэдээлэл"
                className="border-input placeholder:text-muted-foreground focus-visible:ring-ring/50 w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-[3px]"
              />
            </div>

            <div className="space-y-2 border-t pt-4 text-sm">
              <SummaryRow
                label={`Барааны дүн (${formatNumber(items.length)})`}
                value={formatCurrency(subtotal)}
              />
              <SummaryRow
                label="Хүргэлтийн төлбөр"
                value={formatCurrency(deliveryFee)}
                hint={district ? undefined : "Дүүрэг сонгоход тодорхой болно"}
              />
              <div className="flex items-center justify-between border-t pt-3 text-base font-semibold">
                <span>Нийт төлбөр</span>
                <span className="tabular-nums">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
            </div>

            <Button
              type="submit"
              className={cn(
                "h-11 w-full",
                "bg-success text-success-foreground hover:bg-success/90",
              )}
              disabled={pending || items.length === 0}
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Хүргэлтэд илгээх
            </Button>

            <p className="text-muted-foreground text-center text-xs">
              Захиалга үүсэхэд барааны үлдэгдэл автоматаар хасагдана.
              Төлбөрийн төрлийг жолооч хүргэх үедээ хэрэглэгчээс асууж
              тэмдэглэнэ.
            </p>
          </div>
        </Card>
      </div>
    </form>
  );
}

function SectionHeader({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="border-b px-5 py-4">
      <h2 className="font-medium">{title}</h2>
      {hint && <p className="text-muted-foreground mt-0.5 text-xs">{hint}</p>}
    </div>
  );
}

function SummaryRow({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">
        {label}
        {hint && <span className="block text-xs opacity-70">{hint}</span>}
      </span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

type FieldProps = {
  label: string;
  name: string;
  error?: string;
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
