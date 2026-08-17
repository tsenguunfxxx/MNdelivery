import { AlertTriangle, Package } from "lucide-react";
import type { Metadata } from "next";
import {
  ListToolbar,
  type ToolbarTab,
} from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import { Card } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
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
import { formatCurrency, formatNumber } from "@/lib/utils/format";
import { PRODUCT_STATUS_LABEL } from "@/lib/utils/labels";

export const metadata: Metadata = { title: "Бараа" };

function parseFilter(value: string | undefined): ProductStockFilter {
  if (value === "ACTIVE" || value === "INACTIVE" || value === "LOW_STOCK") {
    return value;
  }
  return "ALL";
}

/**
 * Админ бүх дэлгүүрийн барааг ХАРАХ эрхтэй.
 * Засварыг зөвхөн тухайн дэлгүүр өөрөө хийнэ (өмчлөлийн зааг тодорхой байна).
 */
export default async function AdminProductsPage(
  props: PageProps<"/admin/products">,
) {
  await requireAdmin();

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
    // shopId = null → бүх дэлгүүрийн бараа
    listProducts({
      shopId: null,
      query,
      filter,
      page,
      pageSize: DEFAULT_PAGE_SIZE,
    }),
    countProducts(null),
  ]);

  const buildHref = (nextFilter: ProductStockFilter) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (nextFilter !== "ALL") search.set("filter", nextFilter);
    const qs = search.toString();
    return qs ? `/admin/products?${qs}` : "/admin/products";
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Бараа</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Бүх дэлгүүрийн бүтээгдэхүүн, үлдэгдэл
        </p>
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
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Бараа</th>
                  <th className="px-5 py-3 font-medium">Дэлгүүр</th>
                  <th className="px-5 py-3 font-medium">SKU</th>
                  <th className="px-5 py-3 text-right font-medium">Үнэ</th>
                  <th className="px-5 py-3 text-right font-medium">Үлдэгдэл</th>
                  <th className="px-5 py-3 font-medium">Төлөв</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((product) => {
                  const isLow = product.stock <= product.lowStockThreshold;

                  return (
                    <tr key={product.id} className="border-b last:border-0">
                      <td className="max-w-64 truncate px-5 py-3 font-medium">
                        {product.name}
                      </td>
                      <td className="text-muted-foreground px-5 py-3">
                        {product.shopName}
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
            basePath="/admin/products"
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
