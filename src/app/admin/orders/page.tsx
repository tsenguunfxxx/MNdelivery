import { BadgeCheck, ShoppingCart, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  FilterDate,
  FilterMonth,
  FilterSelect,
} from "@/components/dashboard/filter-field";
import {
  ListToolbar,
  type ToolbarTab,
} from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/status-badge";
import { Card } from "@/components/ui/card";
import type { OrderStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/auth/guards";
import { listDriverOptions } from "@/lib/services/driver";
import {
  getDriverSettlement,
  type DriverSettlementSummary,
} from "@/lib/services/driver-settlement";
import { countOrdersByStatus, listOrders } from "@/lib/services/order";
import {
  orderFilterParams,
  parseOrderFilters,
} from "@/lib/services/order-filters";
import { DEFAULT_PAGE_SIZE, parsePage } from "@/lib/services/pagination";
import { listShopOptions } from "@/lib/services/shop";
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
import {
  RevertSettlementButton,
  SettleDriverButton,
} from "./driver-settlement";

export const metadata: Metadata = { title: "Захиалгууд" };

type StatusFilter = OrderStatus | "ALL";

const VISIBLE_STATUSES: StatusFilter[] = [
  "ALL",
  "PENDING",
  "ASSIGNED",
  "ACCEPTED",
  "PICKED_UP",
  "ON_THE_WAY",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
];

function parseStatus(value: string | undefined): StatusFilter {
  return VISIBLE_STATUSES.find((status) => status === value) ?? "ALL";
}

export default async function AdminOrdersPage(
  props: PageProps<"/admin/orders">,
) {
  await requireAdmin();

  const searchParams = await props.searchParams;
  const parsed = parseOrderFilters(searchParams, { allowShopFilter: true });
  const status = parseStatus(readParam(searchParams, "status"));
  const page = parsePage(readParam(searchParams, "page"));

  // Жолооч + он/сар хоёуланг сонгосон үед л тооцооны самбар гарна
  const settlementKey =
    parsed.raw.driver && parsed.period
      ? { driverId: parsed.raw.driver, period: parsed.period }
      : null;

  const [result, counts, shopOptions, driverOptions, settlement] =
    await Promise.all([
      listOrders({
        shopId: null,
        query: parsed.query,
        status,
        filters: parsed.filters,
        page,
        pageSize: DEFAULT_PAGE_SIZE,
      }),
      countOrdersByStatus(null, parsed.filters),
      listShopOptions(),
      listDriverOptions(),
      settlementKey
        ? getDriverSettlement(settlementKey.driverId, settlementKey.period)
        : null,
    ]);

  const filterParams = orderFilterParams(parsed);

  /** Таб солиход бусад шүүлтүүр хадгалагдана. */
  const buildHref = (nextStatus: StatusFilter) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(filterParams)) {
      if (value) search.set(key, value);
    }
    if (nextStatus !== "ALL") search.set("status", nextStatus);
    const qs = search.toString();
    return qs ? `/admin/orders?${qs}` : "/admin/orders";
  };

  const tabs: ToolbarTab[] = VISIBLE_STATUSES.map((key) => ({
    key,
    label: key === "ALL" ? "Бүгд" : ORDER_STATUS_LABEL[key],
    count: counts[key],
    href: buildHref(key),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Захиалгууд</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Бүх дэлгүүрийн захиалга, хүргэлтийн явц. Жолооч болон тооцооны
          он/сарыг хамт сонгоход сарын тооцоо гарч ирнэ.
        </p>
      </div>

      {settlement && <DriverSettlementPanel summary={settlement} />}

      <Card className="gap-0 overflow-hidden p-0">
        <ListToolbar
          tabs={tabs}
          activeKey={status}
          query={parsed.query}
          searchPlaceholder="Дугаар, нэр, утас, дэлгүүр"
          hidden={{ status: status === "ALL" ? undefined : status }}
          resetHref={
            parsed.isActive
              ? status === "ALL"
                ? "/admin/orders"
                : `/admin/orders?status=${status}`
              : undefined
          }
          filters={
            <>
              <FilterMonth
                name="month"
                label="Тооцооны он/сар"
                value={parsed.raw.month ?? ""}
              />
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
                name="shop"
                label="Дэлгүүр"
                value={parsed.raw.shop ?? ""}
                options={shopOptions}
                placeholder="Бүх дэлгүүр"
              />
              <FilterSelect
                name="driver"
                label="Жолооч"
                value={parsed.raw.driver ?? ""}
                options={driverOptions}
                placeholder="Бүх жолооч"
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
            <p className="text-muted-foreground mt-1 text-xs">
              Шүүлтүүрээ өөрчилж дахин оролдоно уу
            </p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[980px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Дугаар</th>
                  <th className="px-5 py-3 font-medium">Дэлгүүр</th>
                  <th className="px-5 py-3 font-medium">Хэрэглэгч</th>
                  <th className="px-5 py-3 font-medium">Хаяг</th>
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
                        href={`/admin/orders/${order.id}`}
                        className="text-brand font-medium tabular-nums hover:underline"
                      >
                        {formatOrderNumber(order.orderNumber)}
                      </Link>
                    </td>
                    <td className="px-5 py-3">{order.shopName}</td>
                    <td className="px-5 py-3">
                      <p>{order.customerName}</p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {formatPhone(order.customerPhone)}
                      </p>
                    </td>
                    <td className="text-muted-foreground px-5 py-3">
                      {order.district}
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
            basePath="/admin/orders"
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

/**
 * Жолоочийн сарын тооцоо.
 *
 * Жолооч бэлнээр цуглуулсан мөнгөнөөс өөрийн хувиа хасаад үлдсэнийг
 * компанид тушаана. Сөрөг гарвал эсрэгээрээ компани жолоочид өгнө.
 */
function DriverSettlementPanel({
  summary,
}: {
  summary: DriverSettlementSummary;
}) {
  const { settlement, period } = summary;
  const isRefund = summary.amountDue < 0;
  const dueLabel = isRefund ? "Жолоочид өгөх" : "Компанид тушаах";
  const dueAmount = Math.abs(summary.amountDue);

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div className="flex items-center gap-2">
          <Wallet className="text-muted-foreground size-4" />
          <h2 className="font-medium">
            {summary.driverName} · {period.label}
          </h2>
        </div>

        {settlement ? (
          <span className="bg-success/10 text-success inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium">
            <BadgeCheck className="size-3.5" />
            Тушаасан · {formatDateTime(settlement.settledAt)}
          </span>
        ) : (
          <span className="bg-amber-50 text-amber-700 ring-amber-600/20 inline-flex rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset">
            Тооцоо хийгдээгүй
          </span>
        )}
      </div>

      <div className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
        <SettlementCell
          label="Дууссан хүргэлт"
          value={formatNumber(summary.deliveryCount)}
          hint={`Бэлэн бус: ${formatCurrency(summary.nonCashAmount)}`}
        />
        <SettlementCell
          label="Бэлнээр авсан"
          value={formatCurrency(summary.cashCollected)}
          hint="Хэрэглэгчээс бэлнээр"
        />
        <SettlementCell
          label="Жолоочийн орлого"
          value={formatCurrency(summary.driverEarning)}
          hint="Жолоочид үлдэнэ"
        />
        <SettlementCell
          label={dueLabel}
          value={formatCurrency(dueAmount)}
          hint={
            isRefund
              ? "Бэлэн мөнгө хүрэлцээгүй"
              : "Бэлнээр авсан − жолоочийн орлого"
          }
          emphasis
        />
      </div>

      {settlement && (
        <div className="bg-accent/40 border-t px-5 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <span>
              <span className="text-muted-foreground">Тушаасан дүн: </span>
              <span className="font-medium tabular-nums">
                {formatCurrency(settlement.paidAmount)}
              </span>
            </span>
            {settlement.paidAmount !== settlement.amountDue && (
              <span className="text-amber-700">
                Тооцоот дүнгээс{" "}
                {formatCurrency(
                  Math.abs(settlement.paidAmount - settlement.amountDue),
                )}{" "}
                {settlement.paidAmount > settlement.amountDue
                  ? "илүү"
                  : "дутуу"}
              </span>
            )}
            {settlement.settledByName && (
              <span className="text-muted-foreground">
                Тэмдэглэсэн: {settlement.settledByName}
              </span>
            )}
          </div>
          {settlement.note && (
            <p className="text-muted-foreground mt-1 text-xs">
              {settlement.note}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t px-5 py-3">
        {settlement && (
          <RevertSettlementButton
            driverId={summary.driverId}
            month={period.value}
          />
        )}
        <SettleDriverButton
          driverId={summary.driverId}
          month={period.value}
          suggestedAmount={summary.amountDue}
          isResettle={Boolean(settlement)}
        />
      </div>
    </Card>
  );
}

function SettlementCell({
  label,
  value,
  hint,
  emphasis,
}: {
  label: string;
  value: string;
  hint: string;
  emphasis?: boolean;
}) {
  return (
    <div className="bg-card px-5 py-4">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p
        className={
          emphasis
            ? "text-brand mt-1 text-xl font-semibold tabular-nums"
            : "mt-1 text-xl font-semibold tabular-nums"
        }
      >
        {value}
      </p>
      <p className="text-muted-foreground mt-0.5 text-xs">{hint}</p>
    </div>
  );
}
