import { ArrowDown, ArrowUp, Boxes, Equal } from "lucide-react";
import type { Metadata } from "next";
import {
  ListToolbar,
  type ToolbarTab,
} from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import { Card } from "@/components/ui/card";
import { requireShop } from "@/lib/auth/guards";
import {
  DEFAULT_PAGE_SIZE,
  parsePage,
  parseQuery,
} from "@/lib/services/pagination";
import {
  countProducts,
  listProducts,
  listStockHistory,
  type ProductStockFilter,
} from "@/lib/services/product";
import { cn } from "@/lib/utils";
import { formatDateTime, formatNumber } from "@/lib/utils/format";
import { StockAdjustButton } from "./stock-actions";

export const metadata: Metadata = { title: "Үлдэгдэл" };

function parseFilter(value: string | undefined): ProductStockFilter {
  return value === "LOW_STOCK" ? value : "ACTIVE";
}

export default async function ShopInventoryPage(
  props: PageProps<"/shop/inventory">,
) {
  const { shopId } = await requireShop();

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

  const [result, counts, history] = await Promise.all([
    listProducts({ shopId, query, filter, page, pageSize: DEFAULT_PAGE_SIZE }),
    countProducts(shopId),
    listStockHistory(shopId, 15),
  ]);

  const buildHref = (nextFilter: ProductStockFilter) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (nextFilter !== "ACTIVE") search.set("filter", nextFilter);
    const qs = search.toString();
    return qs ? `/shop/inventory?${qs}` : "/shop/inventory";
  };

  const tabs: ToolbarTab[] = [
    {
      key: "ACTIVE",
      label: "Идэвхтэй бараа",
      count: counts.active,
      href: buildHref("ACTIVE"),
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
        <h1 className="text-2xl font-semibold tracking-tight">Үлдэгдэл</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Барааны үлдэгдэл нэмэх, хасах, тохируулах
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="gap-0 overflow-hidden p-0 xl:col-span-2">
          <ListToolbar
            tabs={tabs}
            activeKey={filter}
            query={query}
            searchPlaceholder="Нэр, SKU кодоор хайх"
            hidden={{ filter: filter === "ACTIVE" ? undefined : filter }}
          />

          {result.items.length === 0 ? (
            <div className="px-5 py-16 text-center">
              <Boxes className="text-muted-foreground mx-auto size-8" />
              <p className="mt-3 text-sm font-medium">Бараа олдсонгүй</p>
              <p className="text-muted-foreground mt-1 text-sm">
                Бүтээгдэхүүн хэсгээс бараа бүртгэнэ үү.
              </p>
            </div>
          ) : (
            <ul className="divide-y">
              {result.items.map((product) => {
                const isLow = product.stock <= product.lowStockThreshold;

                return (
                  <li
                    key={product.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {product.name}
                      </p>
                      <p className="text-muted-foreground font-mono text-xs">
                        {product.sku}
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p
                          className={cn(
                            "text-base font-semibold tabular-nums",
                            isLow && "text-amber-600",
                          )}
                        >
                          {formatNumber(product.stock)} ш
                        </p>
                        <p className="text-muted-foreground text-xs">
                          Босго: {formatNumber(product.lowStockThreshold)}
                        </p>
                      </div>
                      <StockAdjustButton product={product} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {result.items.length > 0 && (
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              total={result.total}
              pageSize={result.pageSize}
              basePath="/shop/inventory"
              params={{
                q: query || undefined,
                filter: filter === "ACTIVE" ? undefined : filter,
              }}
            />
          )}
        </Card>

        {/* Өөрчлөлтийн түүх */}
        <Card className="gap-0 p-0">
          <div className="border-b px-5 py-4">
            <h2 className="font-medium">Өөрчлөлтийн түүх</h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Сүүлийн {history.length} өөрчлөлт
            </p>
          </div>

          {history.length === 0 ? (
            <p className="text-muted-foreground px-5 py-12 text-center text-sm">
              Одоогоор өөрчлөлт бүртгэгдээгүй байна.
            </p>
          ) : (
            <ul className="divide-y">
              {history.map((entry) => {
                const delta = entry.to - entry.from;

                return (
                  <li key={entry.id} className="px-5 py-3 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {entry.productName}
                        </p>
                        <p className="text-muted-foreground text-xs">
                          {formatDateTime(entry.createdAt)}
                          {entry.actorName && ` · ${entry.actorName}`}
                        </p>
                      </div>

                      <span
                        className={cn(
                          "flex shrink-0 items-center gap-1 text-xs font-medium tabular-nums",
                          delta > 0
                            ? "text-emerald-600"
                            : delta < 0
                              ? "text-rose-600"
                              : "text-muted-foreground",
                        )}
                      >
                        {delta > 0 ? (
                          <ArrowUp className="size-3.5" />
                        ) : delta < 0 ? (
                          <ArrowDown className="size-3.5" />
                        ) : (
                          <Equal className="size-3.5" />
                        )}
                        {formatNumber(entry.from)} → {formatNumber(entry.to)}
                      </span>
                    </div>
                    {entry.reason && (
                      <p className="text-muted-foreground mt-1 text-xs">
                        {entry.reason}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
