import {
  Banknote,
  BarChart3,
  MapPin,
  Package,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { FilterDate } from "@/components/dashboard/filter-field";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { OrderStatus } from "@/generated/prisma/enums";
import { requireShop } from "@/lib/auth/guards";
import { getShopReport, type ShopReport } from "@/lib/services/shop-report";
import { listShopSettlements } from "@/lib/services/shop-settlement";
import {
  normalizeDateParam,
  parseDateFrom,
  parseDateTo,
} from "@/lib/utils/date-range";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  formatPhone,
} from "@/lib/utils/format";
import {
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
} from "@/lib/utils/labels";
import { formatPeriod } from "@/lib/utils/period";
import { readParam } from "@/lib/utils/search-params";

export const metadata: Metadata = { title: "Тайлан" };

/** Тайланд харуулах гол төлвүүд (бүх 11-ийг харуулбал бөглөрнө) */
const HIGHLIGHT_STATUSES: OrderStatus[] = [
  "PENDING",
  "ON_THE_WAY",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
];

export default async function ShopReportsPage(
  props: PageProps<"/shop/reports">,
) {
  const { shopId } = await requireShop();

  const searchParams = await props.searchParams;
  const fromParam = normalizeDateParam(readParam(searchParams, "from"));
  const toParam = normalizeDateParam(readParam(searchParams, "to"));

  const [report, settlements] = await Promise.all([
    getShopReport(shopId, {
      from: parseDateFrom(fromParam),
      to: parseDateTo(toParam),
    }),
    // Хүргэлтийн компаниас ирсэн шилжүүлгүүд (огнооны шүүлтүүрээс хамаарахгүй)
    listShopSettlements(shopId, 12),
  ]);

  const hasRange = Boolean(fromParam || toParam);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Тайлан</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Дэлгүүрийн борлуулалт, хүргэлтийн зардал, шилдэг бараа
          {hasRange
            ? ` · ${fromParam ?? "эхнээс"} — ${toParam ?? "өнөөдөр"}`
            : " · бүх хугацаа"}
        </p>
      </div>

      {/* Огнооны хязгаар — GET form тул JS-гүйгээр ажиллана */}
      <Card className="p-0">
        <form
          method="get"
          className="flex flex-wrap items-end gap-3 px-5 py-4"
        >
          <FilterDate name="from" label="Эхлэх огноо" value={fromParam ?? ""} />
          <FilterDate name="to" label="Дуусах огноо" value={toParam ?? ""} />
          <Button type="submit" className="h-9">
            Тайлан харах
          </Button>
          {hasRange && (
            <Button variant="ghost" className="h-9" asChild>
              <a href="/shop/reports">Цэвэрлэх</a>
            </Button>
          )}
        </form>
      </Card>

      {/* Гол үзүүлэлт */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Дууссан захиалга"
          value={formatNumber(report.completedOrders)}
          hint={`Дундаж: ${formatCurrency(report.averageOrderValue)}`}
          icon={<ShoppingCart className="size-4" />}
        />
        <StatCard
          label="Барааны борлуулалт"
          value={formatCurrency(report.grossSales)}
          hint="Хүргэлтийн төлбөр ороогүй"
          icon={<TrendingUp className="size-4" />}
        />
        <StatCard
          label="Хүргэлтийн зардал"
          value={formatCurrency(report.deliveryFees)}
          hint="Хүргэлтийн компанид төлсөн"
          icon={<Truck className="size-4" />}
        />
        <StatCard
          label="Цуцлагдсан"
          value={formatNumber(report.cancelledOrders)}
          hint={`Алдагдсан: ${formatCurrency(report.cancelledAmount)}`}
          icon={<XCircle className="size-4" />}
        />
      </div>

      {/* Төлвийн задаргаа */}
      <Card className="gap-0 p-0">
        <SectionHeader icon={<BarChart3 className="size-4" />} title="Захиалгын төлөв" />
        <div className="grid gap-px bg-border sm:grid-cols-3 lg:grid-cols-5">
          {HIGHLIGHT_STATUSES.map((status) => (
            <div key={status} className="bg-card px-5 py-4">
              <p className="text-muted-foreground text-xs">
                {ORDER_STATUS_LABEL[status]}
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {formatNumber(report.statusCounts[status])}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Шилдэг бараа */}
        <Card className="gap-0 p-0">
          <SectionHeader
            icon={<Package className="size-4" />}
            title="Хамгийн их зарагдсан бараа"
          />
          <ReportTable
            columns={["Бараа", "Тоо", "Орлого"]}
            rows={report.topProducts.map((product) => [
              product.name,
              formatNumber(product.quantity),
              formatCurrency(product.revenue),
            ])}
            emptyText="Дууссан захиалга алга."
          />
        </Card>

        {/* Шилдэг хэрэглэгч */}
        <Card className="gap-0 p-0">
          <SectionHeader
            icon={<Users className="size-4" />}
            title="Идэвхтэй хэрэглэгчид"
          />
          <ReportTable
            columns={["Хэрэглэгч", "Захиалга", "Дүн"]}
            rows={report.topCustomers.map((customer) => [
              `${customer.name} · ${formatPhone(customer.phone)}`,
              formatNumber(customer.orders),
              formatCurrency(customer.amount),
            ])}
            emptyText="Дууссан захиалга алга."
          />
        </Card>

        {/* Дүүргээр */}
        <Card className="gap-0 p-0">
          <SectionHeader
            icon={<MapPin className="size-4" />}
            title="Хүргэх бүсээр"
          />
          <ReportTable
            columns={["Хүргэх бүс", "Захиалга", "Дүн"]}
            rows={report.byDistrict.map((row) => [
              row.district,
              formatNumber(row.orders),
              formatCurrency(row.amount),
            ])}
            emptyText="Дууссан захиалга алга."
          />
        </Card>

        {/* Төлбөрийн төрлөөр */}
        <Card className="gap-0 p-0">
          <SectionHeader
            icon={<Wallet className="size-4" />}
            title="Төлбөрийн төрлөөр"
          />
          <ReportTable
            columns={["Төрөл", "Тоо", "Дүн"]}
            rows={report.byPaymentMethod.map((row) => [
              PAYMENT_METHOD_LABEL[row.method],
              formatNumber(row.count),
              formatCurrency(row.amount),
            ])}
            emptyText="Дууссан захиалга алга."
          />
        </Card>
      </div>

      {/* Өдрөөр */}
      <Card className="gap-0 p-0">
        <SectionHeader
          icon={<TrendingUp className="size-4" />}
          title="Өдрийн борлуулалт"
        />
        <DailyChart daily={report.daily} />
      </Card>

      {/* Хүргэлтийн компаниас ирсэн шилжүүлэг */}
      <Card className="gap-0 p-0">
        <SectionHeader
          icon={<Banknote className="size-4" />}
          title="Хүлээн авсан шилжүүлэг"
        />
        {settlements.length === 0 ? (
          <p className="text-muted-foreground px-5 py-10 text-center text-sm">
            Одоогоор шилжүүлэг бүртгэгдээгүй байна. Хүргэлтийн компани сар
            бүрийн барааны борлуулалтыг шилжүүлнэ.
          </p>
        ) : (
          <ReportTable
            columns={["Огноо", "Тооцооны сар", "Шилжүүлсэн дүн"]}
            rows={settlements.map((row) => [
              formatDateTime(row.settledAt),
              formatPeriod(row.periodYear, row.periodMonth),
              formatCurrency(row.paidAmount),
            ])}
            emptyText="Шилжүүлэг алга."
          />
        )}
      </Card>
    </div>
  );
}

function SectionHeader({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 border-b px-5 py-4">
      <span className="text-muted-foreground">{icon}</span>
      <h2 className="font-medium">{title}</h2>
    </div>
  );
}

/** Гурван баганатай энгийн тайлангийн хүснэгт. */
function ReportTable({
  columns,
  rows,
  emptyText,
}: {
  columns: [string, string, string];
  rows: [string, string, string][];
  emptyText: string;
}) {
  if (rows.length === 0) {
    return (
      <p className="text-muted-foreground px-5 py-10 text-center text-sm">
        {emptyText}
      </p>
    );
  }

  return (
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-muted-foreground border-b text-left text-xs">
            <th className="px-5 py-2.5 font-medium">{columns[0]}</th>
            <th className="px-5 py-2.5 text-right font-medium">{columns[1]}</th>
            <th className="px-5 py-2.5 text-right font-medium">{columns[2]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]} className="border-b last:border-0">
              <td className="max-w-56 truncate px-5 py-2.5">{row[0]}</td>
              <td className="px-5 py-2.5 text-right tabular-nums">{row[1]}</td>
              <td className="px-5 py-2.5 text-right font-medium tabular-nums">
                {row[2]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Өдрийн борлуулалтын багана график.
 * Гадаад сан ашиглахгүй — зүгээр л CSS өндөр (энгийн, хөнгөн).
 */
function DailyChart({ daily }: { daily: ShopReport["daily"] }) {
  if (daily.length === 0) {
    return (
      <p className="text-muted-foreground px-5 py-10 text-center text-sm">
        Дууссан захиалга алга.
      </p>
    );
  }

  const max = Math.max(...daily.map((day) => day.amount), 1);
  // Сүүлийн 30 хоногийг л харуулна — эс бөгөөс баганууд нарийсна
  const visible = daily.slice(-30);

  return (
    <div className="space-y-4 p-5">
      <div className="scrollbar-thin flex h-44 items-end gap-1.5 overflow-x-auto">
        {visible.map((day) => (
          <div
            key={day.date}
            className="group flex min-w-8 flex-1 flex-col items-center gap-1.5"
            title={`${day.date} · ${formatCurrency(day.amount)} · ${day.orders} захиалга`}
          >
            <span className="text-muted-foreground text-[10px] tabular-nums opacity-0 transition-opacity group-hover:opacity-100">
              {formatNumber(day.orders)}
            </span>
            <div
              className="bg-brand/80 group-hover:bg-brand w-full rounded-t transition-colors"
              style={{ height: `${Math.max((day.amount / max) * 100, 3)}%` }}
            />
            <span className="text-muted-foreground text-[10px] tabular-nums">
              {day.date.slice(5).replace("-", ".")}
            </span>
          </div>
        ))}
      </div>

      <p className="text-muted-foreground text-xs">
        Хамгийн өндөр өдөр: {formatCurrency(max)} · Нийт {daily.length} өдөр
        {daily.length > 30 && " (сүүлийн 30 харагдаж байна)"} ·{" "}
        {formatDate(new Date(`${daily[0].date}T00:00:00`))}-наас
      </p>
    </div>
  );
}
