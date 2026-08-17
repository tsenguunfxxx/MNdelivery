import { Users } from "lucide-react";
import type { Metadata } from "next";
import { ListToolbar } from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import { Card } from "@/components/ui/card";
import { requireShop } from "@/lib/auth/guards";
import { listCustomers } from "@/lib/services/customer";
import {
  DEFAULT_PAGE_SIZE,
  parsePage,
  parseQuery,
} from "@/lib/services/pagination";
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatPhone,
} from "@/lib/utils/format";

export const metadata: Metadata = { title: "Хэрэглэгчид" };

export default async function ShopCustomersPage(
  props: PageProps<"/shop/customers">,
) {
  const { shopId } = await requireShop();

  const searchParams = await props.searchParams;
  const query = parseQuery(
    typeof searchParams.q === "string" ? searchParams.q : undefined,
  );
  const page = parsePage(
    typeof searchParams.page === "string" ? searchParams.page : undefined,
  );

  const result = await listCustomers({
    shopId,
    query,
    page,
    pageSize: DEFAULT_PAGE_SIZE,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Хэрэглэгчид</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Захиалга өгсөн хэрэглэгчид автоматаар бүртгэгдэнэ
        </p>
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <ListToolbar
          tabs={[
            {
              key: "ALL",
              label: "Бүх хэрэглэгч",
              count: result.total,
              href: "/shop/customers",
            },
          ]}
          activeKey="ALL"
          query={query}
          searchPlaceholder="Нэр, утсаар хайх"
        />

        {result.items.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Users className="text-muted-foreground mx-auto size-8" />
            <p className="mt-3 text-sm font-medium">Хэрэглэгч олдсонгүй</p>
            <p className="text-muted-foreground mt-1 text-sm">
              {query
                ? "Хайлтад тохирох хэрэглэгч байхгүй байна."
                : "Захиалга үүсгэхэд хэрэглэгч автоматаар бүртгэгдэнэ."}
            </p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Хэрэглэгч</th>
                  <th className="px-5 py-3 font-medium">Сүүлийн хаяг</th>
                  <th className="px-5 py-3 text-right font-medium">Захиалга</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Нийт дүн
                  </th>
                  <th className="px-5 py-3 font-medium">Сүүлд захиалсан</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((customer) => (
                  <tr key={customer.id} className="border-b last:border-0">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="bg-accent text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                          {customer.name.charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {customer.name}
                          </p>
                          <p className="text-muted-foreground text-xs tabular-nums">
                            {formatPhone(customer.phone)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="text-muted-foreground max-w-64 truncate px-5 py-3">
                      {customer.lastAddress ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatNumber(customer.orderCount)}
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">
                      {formatCurrency(customer.totalSpent)}
                    </td>
                    <td className="text-muted-foreground px-5 py-3 tabular-nums">
                      {customer.lastOrderAt
                        ? formatDate(customer.lastOrderAt)
                        : "—"}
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
            basePath="/shop/customers"
            params={{ q: query || undefined }}
          />
        )}
      </Card>
    </div>
  );
}
