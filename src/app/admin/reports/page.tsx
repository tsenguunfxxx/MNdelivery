import { Building2, PackageCheck, TrendingUp, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { getRevenueReport } from "@/lib/services/payment";
import { cn } from "@/lib/utils";
import { formatCurrency, formatNumber } from "@/lib/utils/format";

export const metadata: Metadata = { title: "Тайлан" };

/** Хугацааны сонголтууд (өдрөөр) */
const RANGES = [
  { key: "7", label: "Сүүлийн 7 хоног" },
  { key: "30", label: "Сүүлийн 30 хоног" },
  { key: "ALL", label: "Нийт хугацаа" },
] as const;

type RangeKey = (typeof RANGES)[number]["key"];

function parseRange(value: string | undefined): RangeKey {
  return RANGES.find((range) => range.key === value)?.key ?? "30";
}

function rangeStart(range: RangeKey): Date | undefined {
  if (range === "ALL") return undefined;

  const days = Number.parseInt(range, 10);
  const start = new Date();
  start.setDate(start.getDate() - days);
  start.setHours(0, 0, 0, 0);
  return start;
}

export default async function AdminReportsPage(
  props: PageProps<"/admin/reports">,
) {
  await requireAdmin();

  const searchParams = await props.searchParams;
  const range = parseRange(
    typeof searchParams.range === "string" ? searchParams.range : undefined,
  );

  const report = await getRevenueReport(rangeStart(range));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Тайлан</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Дууссан захиалгын орлого, жолоочийн тооцоо
          </p>
        </div>

        <div className="bg-accent flex items-center gap-1 rounded-lg p-1">
          {RANGES.map((option) => (
            <Link
              key={option.key}
              href={`/admin/reports?range=${option.key}`}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                range === option.key
                  ? "bg-card font-medium shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Дууссан захиалга"
          value={formatNumber(report.completedOrders)}
          icon={<PackageCheck className="size-4" />}
        />
        <StatCard
          label="Хүргэлтийн орлого"
          value={formatCurrency(report.deliveryRevenue)}
          hint="Хэрэглэгчээс авсан хүргэлтийн төлбөр"
          icon={<TrendingUp className="size-4" />}
        />
        <StatCard
          label="Жолоочийн тооцоо"
          value={formatCurrency(report.driverPayout)}
          hint="Жолооч нарт олгох дүн"
          icon={<Users className="size-4" />}
        />
        <StatCard
          label="Компанийн орлого"
          value={formatCurrency(report.companyRevenue)}
          hint="Хүргэлтийн орлого − жолоочийн хувь"
          icon={<Building2 className="size-4" />}
          className="border-brand/30 bg-brand/5"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Жолоочийн тооцоо */}
        <Card className="gap-0 overflow-hidden p-0">
          <div className="border-b px-5 py-4">
            <h2 className="font-medium">Жолоочийн тооцоо</h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Дууссан хүргэлтээр
            </p>
          </div>

          {report.perDriver.length === 0 ? (
            <p className="text-muted-foreground px-5 py-12 text-center text-sm">
              Энэ хугацаанд дууссан хүргэлт байхгүй.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Жолооч</th>
                  <th className="px-5 py-3 text-right font-medium">Хүргэлт</th>
                  <th className="px-5 py-3 text-right font-medium">Олговол</th>
                </tr>
              </thead>
              <tbody>
                {report.perDriver.map((driver) => (
                  <tr key={driver.driverId} className="border-b last:border-0">
                    <td className="px-5 py-3 font-medium">
                      {driver.driverName}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNumber(driver.deliveries)}
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">
                      {formatCurrency(driver.earning)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-accent/40">
                  <td className="px-5 py-3 font-medium">Нийт</td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {formatNumber(
                      report.perDriver.reduce((sum, d) => sum + d.deliveries, 0),
                    )}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">
                    {formatCurrency(report.driverPayout)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </Card>

        {/* Дэлгүүрийн борлуулалт */}
        <Card className="gap-0 overflow-hidden p-0">
          <div className="border-b px-5 py-4">
            <h2 className="font-medium">Дэлгүүрийн борлуулалт</h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Барааны дүн ба хүргэлтийн төлбөр
            </p>
          </div>

          {report.perShop.length === 0 ? (
            <p className="text-muted-foreground px-5 py-12 text-center text-sm">
              Энэ хугацаанд дууссан захиалга байхгүй.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Дэлгүүр</th>
                  <th className="px-5 py-3 text-right font-medium">Захиалга</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Барааны дүн
                  </th>
                  <th className="px-5 py-3 text-right font-medium">Хүргэлт</th>
                </tr>
              </thead>
              <tbody>
                {report.perShop.map((shop) => (
                  <tr key={shop.shopName} className="border-b last:border-0">
                    <td className="px-5 py-3 font-medium">{shop.shopName}</td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNumber(shop.orders)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatCurrency(shop.sales)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatCurrency(shop.deliveryFees)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-accent/40">
                  <td className="px-5 py-3 font-medium">Нийт</td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {formatNumber(report.completedOrders)}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">
                    {formatCurrency(report.grossSales)}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">
                    {formatCurrency(report.deliveryRevenue)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
