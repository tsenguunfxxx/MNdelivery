import {
  ArrowLeft,
  BadgeCheck,
  Download,
  History,
  ShoppingCart,
  Store,
  Truck,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FilterMonth } from "@/components/dashboard/filter-field";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import {
  getShopSalesReport,
  listShopSettlements,
} from "@/lib/services/shop-settlement";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatPhone,
} from "@/lib/utils/format";
import { currentPeriod, formatPeriod, parsePeriod } from "@/lib/utils/period";
import { readParam } from "@/lib/utils/search-params";
import { ShopSettlementActions } from "./settlement-actions";

export const metadata: Metadata = { title: "Дэлгүүрийн борлуулалт" };

export default async function AdminShopSalesPage(
  props: PageProps<"/admin/shops/sales">,
) {
  await requireAdmin();

  const searchParams = await props.searchParams;
  const period =
    parsePeriod(readParam(searchParams, "month")) ?? currentPeriod();

  const [report, history] = await Promise.all([
    getShopSalesReport(period),
    listShopSettlements(),
  ]);

  const { totals } = report;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/shops"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
        >
          <ArrowLeft className="size-4" />
          Дэлгүүрүүд
        </Link>

        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Дэлгүүрийн борлуулалт
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {period.label} · дууссан захиалгын барааны үнийн дүн. Шилжүүлэг
          хийсний дараа «Тушаасан» гэж тэмдэглэнэ.
        </p>
      </div>

      {/* Сар сонгох + тайлан татах (GET form тул JS-гүйгээр ажиллана) */}
      <Card className="p-0">
        <form
          method="get"
          className="flex flex-wrap items-end gap-3 px-5 py-4"
        >
          <FilterMonth name="month" label="Он/сар" value={period.value} />
          <Button type="submit" className="h-9">
            Тайлан харах
          </Button>
          <Button variant="outline" className="h-9" asChild>
            {/* Route handler нь эрхийг өөрөө шалгана */}
            <a
              href={`/admin/shops/sales/export?month=${period.value}`}
              download
            >
              <Download className="size-4" />
              CSV татах
            </a>
          </Button>
        </form>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Дууссан захиалга"
          value={formatNumber(totals.orderCount)}
          hint={`${formatNumber(report.rows.length)} дэлгүүр`}
          icon={<ShoppingCart className="size-4" />}
        />
        <StatCard
          label="Дэлгүүрт өгөх"
          value={formatCurrency(totals.salesAmount)}
          hint="Барааны үнийн дүн"
          icon={<Store className="size-4" />}
        />
        <StatCard
          label="Компанид үлдэх"
          value={formatCurrency(totals.deliveryFees)}
          hint="Хүргэлтийн төлбөр"
          icon={<Truck className="size-4" />}
        />
        <StatCard
          label="Шилжүүлсэн"
          value={formatCurrency(totals.paidAmount)}
          hint={
            totals.unsettledShops > 0
              ? `${formatNumber(totals.unsettledShops)} дэлгүүр хүлээгдэж байна`
              : "Бүх дэлгүүр тооцоо хийгдсэн"
          }
          icon={<Wallet className="size-4" />}
        />
      </div>

      {/* Дэлгүүр тус бүрийн задаргаа */}
      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b px-5 py-4">
          <Store className="text-muted-foreground size-4" />
          <h2 className="font-medium">{period.label}-ын борлуулалт</h2>
        </div>

        {report.rows.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Store className="text-muted-foreground mx-auto size-8" />
            <p className="mt-3 text-sm font-medium">Борлуулалт алга</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Энэ сард дууссан захиалга байхгүй байна.
            </p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Дэлгүүр</th>
                  <th className="px-5 py-3 text-right font-medium">Захиалга</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Барааны борлуулалт
                  </th>
                  <th className="px-5 py-3 text-right font-medium">
                    Хүргэлтийн төлбөр
                  </th>
                  <th className="px-5 py-3 font-medium">Шилжүүлэг</th>
                  <th className="px-5 py-3 text-right font-medium">Үйлдэл</th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row) => (
                  <tr key={row.shopId} className="border-b last:border-0">
                    <td className="px-5 py-3">
                      <p className="font-medium">{row.shopName}</p>
                      <p className="text-muted-foreground text-xs tabular-nums">
                        {formatPhone(row.shopPhone)}
                      </p>
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNumber(row.orderCount)}
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">
                      {formatCurrency(row.salesAmount)}
                    </td>
                    <td className="text-muted-foreground px-5 py-3 text-right tabular-nums">
                      {formatCurrency(row.deliveryFees)}
                    </td>
                    <td className="px-5 py-3">
                      {row.settlement ? (
                        <div>
                          <span className="bg-success/10 text-success inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
                            <BadgeCheck className="size-3.5" />
                            {formatCurrency(row.settlement.paidAmount)}
                          </span>
                          <p className="text-muted-foreground mt-1 text-xs tabular-nums">
                            {formatDateTime(row.settlement.settledAt)}
                          </p>
                        </div>
                      ) : (
                        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-600/20 ring-inset">
                          Хүлээгдэж буй
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <ShopSettlementActions
                        shopId={row.shopId}
                        shopName={row.shopName}
                        month={period.value}
                        salesAmount={row.salesAmount}
                        isSettled={row.settlement !== null}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-accent/40 font-medium">
                  <td className="px-5 py-3">Нийт</td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {formatNumber(totals.orderCount)}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {formatCurrency(totals.salesAmount)}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {formatCurrency(totals.deliveryFees)}
                  </td>
                  <td className="px-5 py-3 tabular-nums">
                    {formatCurrency(totals.paidAmount)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      {/* Шилжүүлгийн түүх — он сар өдрөөрөө */}
      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b px-5 py-4">
          <History className="text-muted-foreground size-4" />
          <h2 className="font-medium">Шилжүүлгийн түүх</h2>
        </div>

        {history.length === 0 ? (
          <p className="text-muted-foreground px-5 py-10 text-center text-sm">
            Одоогоор шилжүүлэг бүртгэгдээгүй байна.
          </p>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Огноо</th>
                  <th className="px-5 py-3 font-medium">Дэлгүүр</th>
                  <th className="px-5 py-3 font-medium">Тооцооны сар</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Борлуулалт
                  </th>
                  <th className="px-5 py-3 text-right font-medium">
                    Шилжүүлсэн
                  </th>
                  <th className="px-5 py-3 font-medium">Тэмдэглэсэн</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id} className="border-b last:border-0">
                    <td className="px-5 py-3 tabular-nums">
                      {formatDateTime(row.settledAt)}
                    </td>
                    <td className="px-5 py-3">{row.shopName}</td>
                    <td className="text-muted-foreground px-5 py-3">
                      {formatPeriod(row.periodYear, row.periodMonth)}
                    </td>
                    <td className="text-muted-foreground px-5 py-3 text-right tabular-nums">
                      {formatCurrency(row.salesAmount)}
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">
                      {formatCurrency(row.paidAmount)}
                    </td>
                    <td className="text-muted-foreground px-5 py-3">
                      {row.settledByName ?? "—"}
                      {row.reference && (
                        <p className="text-xs">{row.reference}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
