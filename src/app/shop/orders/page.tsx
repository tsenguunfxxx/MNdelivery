import { Plus, ShoppingCart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterDate, FilterSelect } from "@/components/dashboard/filter-field";
import {
  ListToolbar,
  type ToolbarTab,
} from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { OrderStatus } from "@/generated/prisma/enums";
import { requireShop } from "@/lib/auth/guards";
import { countOrdersByStatus, listOrders } from "@/lib/services/order";
import {
  orderFilterParams,
  parseOrderFilters,
} from "@/lib/services/order-filters";
import { DEFAULT_PAGE_SIZE, parsePage } from "@/lib/services/pagination";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatOrderNumber,
  formatPhone,
} from "@/lib/utils/format";
import {
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/lib/utils/labels";
import { LOCATION_GROUPS } from "@/lib/utils/locations";
import { readParam } from "@/lib/utils/search-params";

export const metadata: Metadata = { title: "Захиалга" };

type StatusFilter = OrderStatus | "ALL";

/** Дэлгүүрийн хувьд хамгийн ач холбогдолтой төлвүүд */
const VISIBLE_STATUSES: StatusFilter[] = [
  "ALL",
  "PENDING",
  "ASSIGNED",
  "ON_THE_WAY",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
];

function parseStatus(value: string | undefined): StatusFilter {
  const found = VISIBLE_STATUSES.find((status) => status === value);
  return found ?? "ALL";
}

export default async function ShopOrdersPage(
  props: PageProps<"/shop/orders">,
) {
  const { shopId } = await requireShop();

  const searchParams = await props.searchParams;
  // ЖИЧ: дэлгүүрийн хэрэглэгч дэлгүүрээр шүүх боломжгүй — өөрийнх нь
  // захиалга л харагдана (session-ий shopId `listOrders` дотор хүчинтэй)
  const parsed = parseOrderFilters(searchParams, { allowShopFilter: false });
  const query = parsed.query;
  const status = parseStatus(readParam(searchParams, "status"));
  const page = parsePage(readParam(searchParams, "page"));

  const [result, counts] = await Promise.all([
    listOrders({
      shopId,
      query,
      status,
      filters: parsed.filters,
      page,
      pageSize: DEFAULT_PAGE_SIZE,
    }),
    countOrdersByStatus(shopId, parsed.filters),
  ]);

  const filterParams = orderFilterParams(parsed);

  const buildHref = (nextStatus: StatusFilter) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(filterParams)) {
      if (value) search.set(key, value);
    }
    if (nextStatus !== "ALL") search.set("status", nextStatus);
    const qs = search.toString();
    return qs ? `/shop/orders?${qs}` : "/shop/orders";
  };

  const tabs: ToolbarTab[] = VISIBLE_STATUSES.map((key) => ({
    key,
    label: key === "ALL" ? "Бүгд" : ORDER_STATUS_LABEL[key],
    count: counts[key],
    href: buildHref(key),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Захиалга</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Дэлгүүрийн бүх захиалга, хүргэлтийн явц
          </p>
        </div>
        <Button asChild>
          <Link href="/shop/orders/new">
            <Plus className="size-4" />
            Захиалга үүсгэх
          </Link>
        </Button>
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <ListToolbar
          tabs={tabs}
          activeKey={status}
          query={query}
          searchPlaceholder="Дугаар, нэр, утсаар хайх"
          hidden={{ status: status === "ALL" ? undefined : status }}
          resetHref={
            parsed.isActive
              ? status === "ALL"
                ? "/shop/orders"
                : `/shop/orders?status=${status}`
              : undefined
          }
          filters={
            <>
              <FilterDate
                name="from"
                label="Эхлэх огноо"
                value={parsed.raw.from ?? ""}
              />
              <FilterDate
                name="to"
                label="Дуусах огноо"
                value={parsed.raw.to ?? ""}
              />
              <FilterSelect
                name="payment"
                label="Төлбөрийн төлөв"
                value={parsed.raw.payment ?? ""}
                options={Object.entries(PAYMENT_STATUS_LABEL).map(
                  ([value, label]) => ({ value, label }),
                )}
              />
              <FilterSelect
                name="method"
                label="Төлбөрийн төрөл"
                value={parsed.raw.method ?? ""}
                options={Object.entries(PAYMENT_METHOD_LABEL).map(
                  ([value, label]) => ({ value, label }),
                )}
              />
              <FilterSelect
                name="district"
                label="Хүргэх бүс"
                value={parsed.raw.district ?? ""}
                groups={LOCATION_GROUPS}
              />
            </>
          }
        />

        {result.items.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <ShoppingCart className="text-muted-foreground mx-auto size-8" />
            <p className="mt-3 text-sm font-medium">Захиалга олдсонгүй</p>
            <p className="text-muted-foreground mt-1 text-sm">
              {query
                ? "Хайлтад тохирох захиалга байхгүй байна."
                : "Эхний захиалгаа үүсгэнэ үү."}
            </p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Дугаар</th>
                  <th className="px-5 py-3 font-medium">Хэрэглэгч</th>
                  <th className="px-5 py-3 font-medium">Хаяг</th>
                  <th className="px-5 py-3 text-right font-medium">Бараа</th>
                  <th className="px-5 py-3 text-right font-medium">Дүн</th>
                  <th className="px-5 py-3 font-medium">Төлбөр</th>
                  <th className="px-5 py-3 font-medium">Төлөв</th>
                  <th className="px-5 py-3 font-medium">Жолооч</th>
                  <th className="px-5 py-3 font-medium">Огноо</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((order) => (
                  <tr
                    key={order.id}
                    className="hover:bg-accent/40 border-b transition-colors last:border-0"
                  >
                    <td className="px-5 py-3">
                      <Link
                        href={`/shop/orders/${order.id}`}
                        className="text-brand font-medium tabular-nums hover:underline"
                      >
                        {formatOrderNumber(order.orderNumber)}
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      <p>{order.customerName}</p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {formatPhone(order.customerPhone)}
                      </p>
                    </td>
                    <td className="text-muted-foreground px-5 py-3">
                      {order.district}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNumber(order.itemCount)}
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td className="px-5 py-3">
                      <PaymentStatusBadge status={order.paymentStatus} />
                    </td>
                    <td className="px-5 py-3">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="text-muted-foreground px-5 py-3">
                      {order.driverName ?? "—"}
                    </td>
                    <td className="text-muted-foreground px-5 py-3 text-xs tabular-nums">
                      {formatDateTime(order.createdAt)}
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
            basePath="/shop/orders"
            params={{
              ...filterParams,
              status: status === "ALL" ? undefined : status,
            }}
          />
        )}
      </Card>
    </div>
  );
}
