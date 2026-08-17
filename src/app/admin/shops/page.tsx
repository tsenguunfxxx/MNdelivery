import { Store, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ListToolbar,
  type ToolbarTab,
} from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ShopStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/auth/guards";
import {
  DEFAULT_PAGE_SIZE,
  parsePage,
  parseQuery,
} from "@/lib/services/pagination";
import { countShopsByStatus, listShops } from "@/lib/services/shop";
import { cn } from "@/lib/utils";
import { formatDate, formatNumber, formatPhone } from "@/lib/utils/format";
import { SHOP_STATUS_COLOR, SHOP_STATUS_LABEL } from "@/lib/utils/labels";
import { ShopCreateButton, ShopRowActions } from "./shop-actions";

export const metadata: Metadata = { title: "Дэлгүүрүүд" };

type StatusFilter = ShopStatus | "ALL";

const STATUS_TABS: StatusFilter[] = [
  "ALL",
  "PENDING",
  "ACTIVE",
  "INACTIVE",
  "REJECTED",
];

function parseStatus(value: string | undefined): StatusFilter {
  return STATUS_TABS.find((status) => status === value) ?? "ALL";
}

export default async function AdminShopsPage(
  props: PageProps<"/admin/shops">,
) {
  await requireAdmin();

  const searchParams = await props.searchParams;
  const query = parseQuery(
    typeof searchParams.q === "string" ? searchParams.q : undefined,
  );
  const status = parseStatus(
    typeof searchParams.status === "string" ? searchParams.status : undefined,
  );
  const page = parsePage(
    typeof searchParams.page === "string" ? searchParams.page : undefined,
  );

  const [result, counts] = await Promise.all([
    listShops({ query, status, page, pageSize: DEFAULT_PAGE_SIZE }),
    countShopsByStatus(),
  ]);

  const buildFilterHref = (nextStatus: StatusFilter) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (nextStatus !== "ALL") search.set("status", nextStatus);
    const qs = search.toString();
    return qs ? `/admin/shops?${qs}` : "/admin/shops";
  };

  const tabs: ToolbarTab[] = STATUS_TABS.map((key) => ({
    key,
    label: key === "ALL" ? "Бүгд" : SHOP_STATUS_LABEL[key],
    count: counts[key],
    href: buildFilterHref(key),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Дэлгүүрүүд</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Хамтран ажилладаг онлайн дэлгүүрүүдийн бүртгэл
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/admin/shops/sales">
              <TrendingUp className="size-4" />
              Борлуулалт
            </Link>
          </Button>
          <ShopCreateButton />
        </div>
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <ListToolbar
          tabs={tabs}
          activeKey={status}
          query={query}
          searchPlaceholder="Нэр, утас, имэйлээр хайх"
          hidden={{ status: status === "ALL" ? undefined : status }}
        />

        {result.items.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Store className="text-muted-foreground mx-auto size-8" />
            <p className="mt-3 text-sm font-medium">Дэлгүүр олдсонгүй</p>
            <p className="text-muted-foreground mt-1 text-sm">
              {query
                ? "Хайлтад тохирох дэлгүүр байхгүй байна."
                : "Эхний дэлгүүрээ бүртгэнэ үү."}
            </p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[880px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Дэлгүүр</th>
                  <th className="px-5 py-3 font-medium">Холбоо барих</th>
                  <th className="px-5 py-3 font-medium">Хаяг</th>
                  <th className="px-5 py-3 text-right font-medium">Бараа</th>
                  <th className="px-5 py-3 text-right font-medium">Захиалга</th>
                  <th className="px-5 py-3 font-medium">Төлөв</th>
                  <th className="px-5 py-3 font-medium">Бүртгэсэн</th>
                  <th className="px-5 py-3 text-right font-medium">Үйлдэл</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((shop) => (
                  <tr key={shop.id} className="border-b last:border-0">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="bg-accent text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold">
                          {shop.name.charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{shop.name}</p>
                          <p className="text-muted-foreground truncate text-xs">
                            {shop.ownerEmail ?? "Нэвтрэх эрх байхгүй"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <p className="tabular-nums">{formatPhone(shop.phone)}</p>
                      {shop.email && (
                        <p className="text-muted-foreground text-xs">
                          {shop.email}
                        </p>
                      )}
                    </td>
                    <td className="text-muted-foreground max-w-56 truncate px-5 py-3">
                      {shop.address ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNumber(shop.productCount)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNumber(shop.orderCount)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset",
                          SHOP_STATUS_COLOR[shop.status],
                        )}
                      >
                        {SHOP_STATUS_LABEL[shop.status]}
                      </span>
                      {shop.status === "REJECTED" && shop.rejectReason && (
                        <p className="text-muted-foreground mt-1 max-w-40 truncate text-xs">
                          {shop.rejectReason}
                        </p>
                      )}
                    </td>
                    <td className="text-muted-foreground px-5 py-3 tabular-nums">
                      {formatDate(shop.createdAt)}
                    </td>
                    <td className="px-5 py-3">
                      <ShopRowActions shop={shop} />
                    </td>
                  </tr>
                ))}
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
            basePath="/admin/shops"
            params={{
              q: query || undefined,
              status: status === "ALL" ? undefined : status,
            }}
          />
        )}
      </Card>
    </div>
  );
}
