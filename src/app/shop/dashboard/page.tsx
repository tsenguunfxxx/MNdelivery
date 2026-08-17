import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Package,
  Plus,
  ShoppingCart,
  XCircle,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireShop } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma/client";
import { getShopDashboardStats } from "@/lib/services/dashboard";
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatOrderNumber,
} from "@/lib/utils/format";
import { ORDER_STATUS_COLOR, ORDER_STATUS_LABEL } from "@/lib/utils/labels";

export const metadata: Metadata = { title: "Хянах самбар" };

export default async function ShopDashboardPage() {
  const { shopId } = await requireShop();

  // Query бүр shopId-аар хязгаарлагдана — өөр дэлгүүрийн өгөгдөл харагдахгүй
  const [stats, recentOrders, lowStock] = await Promise.all([
    getShopDashboardStats(shopId),
    prisma.order.findMany({
      where: { shopId },
      take: 6,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        createdAt: true,
        customer: { select: { name: true } },
      },
    }),
    prisma.product.findMany({
      where: { shopId, status: "ACTIVE", stock: { lte: 5 } },
      take: 5,
      orderBy: { stock: "asc" },
      select: { id: true, name: true, sku: true, stock: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Хянах самбар
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Өнөөдрийн захиалга, барааны үлдэгдэл
          </p>
        </div>
        <Button asChild>
          <Link href="/shop/orders/new">
            <Plus className="size-4" />
            Захиалга үүсгэх
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Өнөөдрийн захиалга"
          value={formatNumber(stats.todayOrders)}
          icon={<ShoppingCart className="size-4" />}
        />
        <StatCard
          label="Хүлээгдэж буй"
          value={formatNumber(stats.pendingOrders)}
          icon={<Clock className="size-4" />}
        />
        <StatCard
          label="Хүргэгдсэн"
          value={formatNumber(stats.deliveredOrders)}
          icon={<CheckCircle2 className="size-4" />}
        />
        <StatCard
          label="Цуцлагдсан"
          value={formatNumber(stats.cancelledOrders)}
          icon={<XCircle className="size-4" />}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="gap-0 overflow-hidden p-0 lg:col-span-2">
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="font-medium">Сүүлийн захиалгууд</h2>
            <Link
              href="/shop/orders"
              className="text-brand text-xs hover:underline"
            >
              Бүгдийг харах
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <p className="text-muted-foreground px-5 py-12 text-center text-sm">
              Одоогоор захиалга байхгүй байна.
            </p>
          ) : (
            <ul className="divide-y">
              {recentOrders.map((order) => (
                <li
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium tabular-nums">
                      {formatOrderNumber(order.orderNumber)}
                      <span className="text-muted-foreground ml-2 font-normal">
                        {order.customer.name}
                      </span>
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset ${ORDER_STATUS_COLOR[order.status]}`}
                    >
                      {ORDER_STATUS_LABEL[order.status]}
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatCurrency(order.totalAmount)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <StatCard
            label="Нийт бүтээгдэхүүн"
            value={formatNumber(stats.totalProducts)}
            hint={`Үлдэгдэл багатай: ${formatNumber(stats.lowStockProducts)}`}
            icon={<Package className="size-4" />}
          />

          <Card className="gap-0 p-0">
            <div className="flex items-center gap-2 border-b px-5 py-4">
              <AlertTriangle className="size-4 text-amber-500" />
              <h2 className="font-medium">Үлдэгдэл багатай бараа</h2>
            </div>
            {lowStock.length === 0 ? (
              <p className="text-muted-foreground px-5 py-8 text-center text-sm">
                Үлдэгдэл хангалттай байна.
              </p>
            ) : (
              <ul className="divide-y">
                {lowStock.map((product) => (
                  <li
                    key={product.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{product.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {product.sku}
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-600/20 ring-inset tabular-nums">
                      {formatNumber(product.stock)} ш
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
