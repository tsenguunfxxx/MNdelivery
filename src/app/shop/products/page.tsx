import { AlertTriangle, Package } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { ListToolbar, type ToolbarTab } from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import { Card } from "@/components/ui/card";
import { requireShop } from "@/lib/auth/guards";
import { isImageUploadConfigured } from "@/lib/services/upload";
import {
  DEFAULT_PAGE_SIZE,
  parsePage,
  parseQuery,
} from "@/lib/services/pagination";
import {
  countProducts,
  listProducts,
  type ProductStockFilter,
} from "@/lib/services/product";
import { cn } from "@/lib/utils";
import { formatCurrency, formatDate, formatNumber } from "@/lib/utils/format";
import { PRODUCT_STATUS_LABEL } from "@/lib/utils/labels";
import { ProductCreateButton, ProductRowActions } from "./product-actions";

export const metadata: Metadata = { title: "Бүтээгдэхүүн" };

function parseFilter(value: string | undefined): ProductStockFilter {
  if (value === "ACTIVE" || value === "INACTIVE" || value === "LOW_STOCK") {
    return value;
  }
  return "ALL";
}

export default async function ShopProductsPage(
  props: PageProps<"/shop/products">,
) {
  const { shopId } = await requireShop();

  // Cloudinary тохиргоо дутуу бол зураг нэмэх товчийг идэвхгүй болгоно
  const uploadEnabled = isImageUploadConfigured();

  const searchParams = await props.searchParams;
  const query = parseQuery(
    typeof searchParams.q === "string" ? searchParams.q : undefined,
  );
  const filter = parseFilter(
    typeof searchParams.filter === "string" ? searchParams.filter : undefined,
  );
  const page = parsePage(
    typeof searchParams.page === "string" ? searchParams.page : undefined,
  );

  const [result, counts] = await Promise.all([
    listProducts({ shopId, query, filter, page, pageSize: DEFAULT_PAGE_SIZE }),
    countProducts(shopId),
  ]);

  const buildHref = (nextFilter: ProductStockFilter) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (nextFilter !== "ALL") search.set("filter", nextFilter);
    const qs = search.toString();
    return qs ? `/shop/products?${qs}` : "/shop/products";
  };

  const tabs: ToolbarTab[] = [
    { key: "ALL", label: "Бүгд", count: counts.all, href: buildHref("ALL") },
    {
      key: "ACTIVE",
      label: "Идэвхтэй",
      count: counts.active,
      href: buildHref("ACTIVE"),
    },
    {
      key: "INACTIVE",
      label: "Идэвхгүй",
      count: counts.inactive,
      href: buildHref("INACTIVE"),
    },
    {
      key: "LOW_STOCK",
      label: "Үлдэгдэл багатай",
      count: counts.lowStock,
      href: buildHref("LOW_STOCK"),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Бүтээгдэхүүн
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Дэлгүүрийн бараа, үнэ, үлдэгдлийн бүртгэл
          </p>
        </div>
        <ProductCreateButton uploadEnabled={uploadEnabled} />
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <ListToolbar
          tabs={tabs}
          activeKey={filter}
          query={query}
          searchPlaceholder="Нэр, SKU кодоор хайх"
          hidden={{ filter: filter === "ALL" ? undefined : filter }}
        />

        {result.items.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Package className="text-muted-foreground mx-auto size-8" />
            <p className="mt-3 text-sm font-medium">Бараа олдсонгүй</p>
            <p className="text-muted-foreground mt-1 text-sm">
              {query
                ? "Хайлтад тохирох бараа байхгүй байна."
                : "Эхний бараагаа бүртгэнэ үү."}
            </p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Бараа</th>
                  <th className="px-5 py-3 font-medium">SKU</th>
                  <th className="px-5 py-3 text-right font-medium">Үнэ</th>
                  <th className="px-5 py-3 text-right font-medium">Үлдэгдэл</th>
                  <th className="px-5 py-3 font-medium">Төлөв</th>
                  <th className="px-5 py-3 font-medium">Бүртгэсэн</th>
                  <th className="px-5 py-3 text-right font-medium">Үйлдэл</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((product) => {
                  const isLow = product.stock <= product.lowStockThreshold;

                  return (
                    <tr key={product.id} className="border-b last:border-0">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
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
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {product.name}
                            </p>
                            {product.description && (
                              <p className="text-muted-foreground max-w-64 truncate text-xs">
                                {product.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="text-muted-foreground px-5 py-3 font-mono text-xs">
                        {product.sku}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">
                        {formatCurrency(product.price)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 tabular-nums",
                            isLow && "font-medium text-amber-600",
                          )}
                        >
                          {isLow && <AlertTriangle className="size-3.5" />}
                          {formatNumber(product.stock)} ш
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset",
                            product.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                              : "bg-neutral-100 text-neutral-600 ring-neutral-500/20",
                          )}
                        >
                          {PRODUCT_STATUS_LABEL[product.status]}
                        </span>
                      </td>
                      <td className="text-muted-foreground px-5 py-3 tabular-nums">
                        {formatDate(product.createdAt)}
                      </td>
                      <td className="px-5 py-3">
                        <ProductRowActions
                        product={product}
                        uploadEnabled={uploadEnabled}
                      />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {result.items.length > 0 && (
          <Pagination
            page={result.page}
            pageCount={result.pageCount}
            total={result.total}
            pageSize={result.pageSize}
            basePath="/shop/products"
            params={{
              q: query || undefined,
              filter: filter === "ALL" ? undefined : filter,
            }}
          />
        )}
      </Card>
    </div>
  );
}
