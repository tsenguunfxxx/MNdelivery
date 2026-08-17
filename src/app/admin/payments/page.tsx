import { Banknote, CreditCard, Landmark, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterDate, FilterSelect } from "@/components/dashboard/filter-field";
import {
  ListToolbar,
  type ToolbarTab,
} from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import { StatCard } from "@/components/dashboard/stat-card";
import { PaymentStatusBadge } from "@/components/orders/status-badge";
import { Card } from "@/components/ui/card";
import type { PaymentMethod, PaymentStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/auth/guards";
import {
  DEFAULT_PAGE_SIZE,
  parsePage,
  parseQuery,
} from "@/lib/services/pagination";
import { getPaymentTotals, listPayments } from "@/lib/services/payment";
import { listShopOptions } from "@/lib/services/shop";
import {
  normalizeDateParam,
  parseDateFrom,
  parseDateTo,
} from "@/lib/utils/date-range";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatOrderNumber,
} from "@/lib/utils/format";
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
} from "@/lib/utils/labels";
import {
  readEnumParam,
  readIdParam,
  readParam,
} from "@/lib/utils/search-params";

export const metadata: Metadata = { title: "Төлбөр" };

type MethodFilter = PaymentMethod | "ALL";

const METHODS: MethodFilter[] = [
  "ALL",
  "CASH",
  "QPAY",
  "BANK_TRANSFER",
  "PREPAID",
];

function parseMethod(value: string | undefined): MethodFilter {
  return METHODS.find((method) => method === value) ?? "ALL";
}

const PAYMENT_STATUSES: PaymentStatus[] = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
];

export default async function AdminPaymentsPage(
  props: PageProps<"/admin/payments">,
) {
  await requireAdmin();

  const searchParams = await props.searchParams;
  const query = parseQuery(readParam(searchParams, "q"));
  const method = parseMethod(readParam(searchParams, "method"));
  const status = readEnumParam(searchParams, "status", PAYMENT_STATUSES);
  const shop = readIdParam(searchParams, "shop");
  const fromParam = normalizeDateParam(readParam(searchParams, "from"));
  const toParam = normalizeDateParam(readParam(searchParams, "to"));
  const page = parsePage(readParam(searchParams, "page"));

  const [result, totals, shopOptions] = await Promise.all([
    listPayments({
      query,
      method,
      status: status ?? "ALL",
      shopId: shop,
      from: parseDateFrom(fromParam),
      to: parseDateTo(toParam),
      page,
      pageSize: DEFAULT_PAGE_SIZE,
    }),
    getPaymentTotals(),
    listShopOptions(),
  ]);

  /** Табнаас бусад шүүлтүүрийг хадгална. */
  const filterParams: Record<string, string | undefined> = {
    q: query || undefined,
    status,
    shop,
    from: fromParam,
    to: toParam,
  };

  const hasFilters = Object.values(filterParams).some(Boolean);

  const buildHref = (nextMethod: MethodFilter) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(filterParams)) {
      if (value) search.set(key, value);
    }
    if (nextMethod !== "ALL") search.set("method", nextMethod);
    const qs = search.toString();
    return qs ? `/admin/payments?${qs}` : "/admin/payments";
  };

  const tabs: ToolbarTab[] = METHODS.map((key) => ({
    key,
    label: key === "ALL" ? "Бүгд" : PAYMENT_METHOD_LABEL[key],
    count: key === "ALL" ? undefined : totals.byMethod[key].count,
    href: buildHref(key),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Төлбөр</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Баталгаажсан төлбөрүүд болон төрлөөр ангилсан тооцоо
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Бэлэн мөнгө"
          value={formatCurrency(totals.byMethod.CASH.amount)}
          hint={`${formatNumber(totals.byMethod.CASH.count)} гүйлгээ`}
          icon={<Banknote className="size-4" />}
        />
        <StatCard
          label="QPay"
          value={formatCurrency(totals.byMethod.QPAY.amount)}
          hint={`${formatNumber(totals.byMethod.QPAY.count)} гүйлгээ`}
          icon={<CreditCard className="size-4" />}
        />
        <StatCard
          label="Банкны шилжүүлэг"
          value={formatCurrency(totals.byMethod.BANK_TRANSFER.amount)}
          hint={`${formatNumber(totals.byMethod.BANK_TRANSFER.count)} гүйлгээ`}
          icon={<Landmark className="size-4" />}
        />
        <StatCard
          label="Нийт төлөгдсөн"
          value={formatCurrency(totals.paidTotal)}
          hint={`Хүлээгдэж буй: ${formatCurrency(totals.pendingTotal)}`}
          icon={<Wallet className="size-4" />}
        />
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <ListToolbar
          tabs={tabs}
          activeKey={method}
          query={query}
          searchPlaceholder="Дугаар, дэлгүүр, гүйлгээний утга"
          hidden={{ method: method === "ALL" ? undefined : method }}
          resetHref={
            hasFilters
              ? method === "ALL"
                ? "/admin/payments"
                : `/admin/payments?method=${method}`
              : undefined
          }
          filters={
            <>
              <FilterDate
                name="from"
                label="Эхлэх огноо"
                value={fromParam ?? ""}
              />
              <FilterDate name="to" label="Дуусах огноо" value={toParam ?? ""} />
              <FilterSelect
                name="shop"
                label="Дэлгүүр"
                value={shop ?? ""}
                options={shopOptions}
                placeholder="Бүх дэлгүүр"
              />
              <FilterSelect
                name="status"
                label="Төлбөрийн төлөв"
                value={status ?? ""}
                options={PAYMENT_STATUSES.map((value) => ({
                  value,
                  label: PAYMENT_STATUS_LABEL[value],
                }))}
              />
            </>
          }
        />

        {result.items.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Wallet className="text-muted-foreground mx-auto size-8" />
            <p className="mt-3 text-sm font-medium">Төлбөр олдсонгүй</p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[940px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Захиалга</th>
                  <th className="px-5 py-3 font-medium">Дэлгүүр</th>
                  <th className="px-5 py-3 font-medium">Хэрэглэгч</th>
                  <th className="px-5 py-3 font-medium">Төрөл</th>
                  <th className="px-5 py-3 text-right font-medium">Дүн</th>
                  <th className="px-5 py-3 font-medium">Төлөв</th>
                  <th className="px-5 py-3 font-medium">Жолооч</th>
                  <th className="px-5 py-3 font-medium">Баталгаажсан</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((payment) => (
                  <tr key={payment.id} className="border-b last:border-0">
                    <td className="px-5 py-3">
                      <Link
                        href={`/admin/orders/${payment.orderId}`}
                        className="text-brand font-medium tabular-nums hover:underline"
                      >
                        {formatOrderNumber(payment.orderNumber)}
                      </Link>
                    </td>
                    <td className="px-5 py-3">{payment.shopName}</td>
                    <td className="px-5 py-3">{payment.customerName}</td>
                    <td className="px-5 py-3">
                      {payment.method
                        ? PAYMENT_METHOD_LABEL[payment.method]
                        : "—"}
                      {payment.reference && (
                        <p className="text-muted-foreground text-xs">
                          {payment.reference}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">
                      {formatCurrency(payment.amount)}
                    </td>
                    <td className="px-5 py-3">
                      <PaymentStatusBadge status={payment.status} />
                    </td>
                    <td className="text-muted-foreground px-5 py-3">
                      {payment.driverName ?? "—"}
                    </td>
                    <td className="text-muted-foreground px-5 py-3 text-xs">
                      {payment.confirmedAt ? (
                        <>
                          <span className="tabular-nums">
                            {formatDateTime(payment.confirmedAt)}
                          </span>
                          {payment.confirmedByName && (
                            <p>{payment.confirmedByName}</p>
                          )}
                        </>
                      ) : (
                        "—"
                      )}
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
            basePath="/admin/payments"
            params={{
              ...filterParams,
              method: method === "ALL" ? undefined : method,
            }}
          />
        )}
      </Card>
    </div>
  );
}
