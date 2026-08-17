import { Users } from "lucide-react";
import type { Metadata } from "next";
import {
  ListToolbar,
  type ToolbarTab,
} from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import { Card } from "@/components/ui/card";
import type { DriverStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/auth/guards";
import { countDriversByStatus, listDrivers } from "@/lib/services/driver";
import {
  DEFAULT_PAGE_SIZE,
  parsePage,
  parseQuery,
} from "@/lib/services/pagination";
import { cn } from "@/lib/utils";
import { formatDate, formatNumber, formatPhone } from "@/lib/utils/format";
import { DRIVER_STATUS_LABEL, VEHICLE_TYPE_LABEL } from "@/lib/utils/labels";
import { DriverCreateButton, DriverRowActions } from "./driver-actions";

export const metadata: Metadata = { title: "Жолооч нар" };

type StatusFilter = DriverStatus | "ALL";

const STATUS_STYLE: Record<DriverStatus, string> = {
  AVAILABLE: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  BUSY: "bg-amber-50 text-amber-700 ring-amber-600/20",
  OFFLINE: "bg-neutral-100 text-neutral-600 ring-neutral-500/20",
  INACTIVE: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

function parseStatus(value: string | undefined): StatusFilter {
  if (
    value === "AVAILABLE" ||
    value === "BUSY" ||
    value === "OFFLINE" ||
    value === "INACTIVE"
  ) {
    return value;
  }
  return "ALL";
}

export default async function AdminDriversPage(
  props: PageProps<"/admin/drivers">,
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
    listDrivers({ query, status, page, pageSize: DEFAULT_PAGE_SIZE }),
    countDriversByStatus(),
  ]);

  const buildFilterHref = (nextStatus: StatusFilter) => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (nextStatus !== "ALL") search.set("status", nextStatus);
    const qs = search.toString();
    return qs ? `/admin/drivers?${qs}` : "/admin/drivers";
  };

  const tabs: ToolbarTab[] = (
    ["ALL", "AVAILABLE", "BUSY", "OFFLINE", "INACTIVE"] as const
  ).map((key) => ({
    key,
    label: key === "ALL" ? "Бүгд" : DRIVER_STATUS_LABEL[key],
    count: counts[key],
    href: buildFilterHref(key),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Жолооч нар</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Хүргэлт гүйцэтгэх жолоочдын бүртгэл
          </p>
        </div>
        <DriverCreateButton />
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <ListToolbar
          tabs={tabs}
          activeKey={status}
          query={query}
          searchPlaceholder="Нэр, утас, дугаараар хайх"
          hidden={{ status: status === "ALL" ? undefined : status }}
        />

        {result.items.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Users className="text-muted-foreground mx-auto size-8" />
            <p className="mt-3 text-sm font-medium">Жолооч олдсонгүй</p>
            <p className="text-muted-foreground mt-1 text-sm">
              {query
                ? "Хайлтад тохирох жолооч байхгүй байна."
                : "Эхний жолоочоо бүртгэнэ үү."}
            </p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[880px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Жолооч</th>
                  <th className="px-5 py-3 font-medium">Утас</th>
                  <th className="px-5 py-3 font-medium">Тээвэр</th>
                  <th className="px-5 py-3 text-right font-medium">Идэвхтэй</th>
                  <th className="px-5 py-3 text-right font-medium">Дууссан</th>
                  <th className="px-5 py-3 font-medium">Төлөв</th>
                  <th className="px-5 py-3 font-medium">Бүртгэсэн</th>
                  <th className="px-5 py-3 text-right font-medium">Үйлдэл</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((driver) => (
                  <tr key={driver.id} className="border-b last:border-0">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="bg-accent text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                          {driver.name.charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{driver.name}</p>
                          <p className="text-muted-foreground truncate text-xs">
                            {driver.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {formatPhone(driver.phone)}
                    </td>
                    <td className="px-5 py-3">
                      <p>{VEHICLE_TYPE_LABEL[driver.vehicleType]}</p>
                      {driver.vehicleNumber && (
                        <p className="text-muted-foreground text-xs">
                          {driver.vehicleNumber}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNumber(driver.activeDeliveries)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNumber(driver.completedDeliveries)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset",
                          STATUS_STYLE[driver.status],
                        )}
                      >
                        {DRIVER_STATUS_LABEL[driver.status]}
                      </span>
                    </td>
                    <td className="text-muted-foreground px-5 py-3 tabular-nums">
                      {formatDate(driver.createdAt)}
                    </td>
                    <td className="px-5 py-3">
                      <DriverRowActions driver={driver} />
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
            basePath="/admin/drivers"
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
