import {
  CheckCircle2,
  Clock,
  ShoppingCart,
  Store,
  Truck,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import type { Metadata } from "next";
import { StatCard } from "@/components/dashboard/stat-card";
import { Card } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma/client";
import { getAdminDashboardStats } from "@/lib/services/dashboard";
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatOrderNumber,
  formatPhone,
} from "@/lib/utils/format";
import { ORDER_STATUS_COLOR, ORDER_STATUS_LABEL } from "@/lib/utils/labels";

export const metadata: Metadata = { title: "Хянах самбар" };

export default async function AdminDashboardPage() {
  await requireAdmin();

  const [stats, recentOrders] = await Promise.all([
    getAdminDashboardStats(),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        createdAt: true,
        shop: { select: { name: true } },
        customer: { select: { name: true, phone: true } },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Хянах самбар</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Системийн өнөөдрийн ерөнхий байдал
        </p>
      </div>

      {/* Үндсэн үзүүлэлтүүд */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Нийт захиалга"
          value={formatNumber(stats.totalOrders)}
          hint={`Өнөөдөр: ${formatNumber(stats.todayOrders)}`}
          icon={<ShoppingCart className="size-4" />}
        />
        <StatCard
          label="Идэвхтэй хүргэлтүүд"
          value={formatNumber(stats.activeDeliveries)}
          hint="Замд яваа болон хүлээгдэж буй"
          icon={<Truck className="size-4" />}
        />
        <StatCard
          label="Хүргэгдсэн захиалга"
          value={formatNumber(
            stats.byStatus.DELIVERED +
              stats.byStatus.PAYMENT_CONFIRMED +
              stats.byStatus.COMPLETED,
          )}
          hint={`Дууссан: ${formatNumber(stats.byStatus.COMPLETED)}`}
          icon={<CheckCircle2 className="size-4" />}
        />
        <StatCard
          label="Нийт орлого (₮)"
          value={formatCurrency(stats.totalRevenue)}
          hint={`Компанийн орлого: ${formatCurrency(stats.companyRevenue)}`}
          icon={<Wallet className="size-4" />}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Хүлээгдэж буй"
          value={formatNumber(stats.byStatus.PENDING)}
          icon={<Clock className="size-4" />}
        />
        <StatCard
          label="Цуцлагдсан"
          value={formatNumber(stats.byStatus.CANCELLED)}
          icon={<XCircle className="size-4" />}
        />
        <StatCard
          label="Идэвхтэй дэлгүүр"
          value={formatNumber(stats.activeShops)}
          icon={<Store className="size-4" />}
        />
        <StatCard
          label="Идэвхтэй жолооч"
          value={formatNumber(stats.activeDrivers)}
          icon={<Users className="size-4" />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Сүүлийн захиалгууд */}
        <Card className="gap-0 overflow-hidden p-0 xl:col-span-2">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="font-medium">Сүүлийн захиалгууд</h2>
            <span className="text-muted-foreground text-xs">
              Сүүлийн {recentOrders.length}
            </span>
          </div>

          {recentOrders.length === 0 ? (
            <EmptyState message="Одоогоор захиалга бүртгэгдээгүй байна." />
          ) : (
            <div className="scrollbar-thin overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="text-muted-foreground border-b text-left text-xs">
                    <th className="px-5 py-3 font-medium">Дугаар</th>
                    <th className="px-5 py-3 font-medium">Дэлгүүр</th>
                    <th className="px-5 py-3 font-medium">Хэрэглэгч</th>
                    <th className="px-5 py-3 font-medium">Төлөв</th>
                    <th className="px-5 py-3 text-right font-medium">Дүн</th>
                    <th className="px-5 py-3 font-medium">Огноо</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id} className="border-b last:border-0">
                      <td className="px-5 py-3 font-medium tabular-nums">
                        {formatOrderNumber(order.orderNumber)}
                      </td>
                      <td className="px-5 py-3">{order.shop.name}</td>
                      <td className="px-5 py-3">
                        <span className="block">{order.customer.name}</span>
                        <span className="text-muted-foreground text-xs">
                          {formatPhone(order.customer.phone)}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset ${ORDER_STATUS_COLOR[order.status]}`}
                        >
                          {ORDER_STATUS_LABEL[order.status]}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">
                        {formatCurrency(order.totalAmount)}
                      </td>
                      <td className="text-muted-foreground px-5 py-3 tabular-nums">
                        {formatDate(order.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Хүргэлтийн төлөв */}
        <Card className="gap-0 p-0">
          <div className="border-b px-5 py-4">
            <h2 className="font-medium">Хүргэлтийн төлөв</h2>
          </div>
          <ul className="divide-y">
            {(
              [
                "PENDING",
                "ASSIGNED",
                "ON_THE_WAY",
                "DELIVERED",
                "COMPLETED",
                "CANCELLED",
              ] as const
            ).map((status) => (
              <li
                key={status}
                className="flex items-center justify-between px-5 py-3 text-sm"
              >
                <span className="text-muted-foreground">
                  {ORDER_STATUS_LABEL[status]}
                </span>
                <span className="font-medium tabular-nums">
                  {formatNumber(stats.byStatus[status])}
                </span>
              </li>
            ))}
          </ul>
          <div className="bg-accent/40 mt-auto space-y-2 border-t px-5 py-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Жолоочийн тооцоо</span>
              <span className="font-medium tabular-nums">
                {formatCurrency(stats.driverPayout)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Компанийн орлого</span>
              <span className="font-medium tabular-nums">
                {formatCurrency(stats.companyRevenue)}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="text-muted-foreground px-5 py-12 text-center text-sm">
      {message}
    </div>
  );
}
