import { MapPin, Package, Phone, Truck, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { requireDriver } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma/client";
import { getDriverDashboardStats } from "@/lib/services/dashboard";
import { ACTIVE_DELIVERY_STATUSES } from "@/lib/services/order-status";
import {
  formatCurrency,
  formatNumber,
  formatOrderNumber,
  formatPhone,
} from "@/lib/utils/format";
import { DELIVERY_STATUS_LABEL } from "@/lib/utils/labels";

export const metadata: Metadata = { title: "Миний хүргэлтүүд" };

export default async function DriverDashboardPage() {
  const { driverId } = await requireDriver();

  // driverId session-оос ирнэ — өөр жолоочийн хүргэлт хэзээ ч харагдахгүй
  const [stats, activeDeliveries] = await Promise.all([
    getDriverDashboardStats(driverId),
    prisma.delivery.findMany({
      where: { driverId, status: { in: ACTIVE_DELIVERY_STATUSES } },
      orderBy: { assignedAt: "asc" },
      select: {
        id: true,
        status: true,
        order: {
          select: {
            orderNumber: true,
            totalAmount: true,
            shop: { select: { name: true } },
            customer: { select: { name: true, phone: true } },
            address: {
              select: {
                district: true,
                khoroo: true,
                building: true,
                apartment: true,
              },
            },
            items: { select: { id: true, productName: true, quantity: true } },
          },
        },
      },
    }),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Миний хүргэлтүүд
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">Өнөөдрийн ажил</p>
      </div>

      {/* Өнөөдрийн товч үзүүлэлт */}
      <div className="grid grid-cols-2 gap-3">
        <MiniStat
          label="Өнөөдрийн хүргэлт"
          value={formatNumber(stats.todayDeliveries)}
          icon={<Truck className="size-4" />}
        />
        <MiniStat
          label="Идэвхтэй"
          value={formatNumber(stats.activeDeliveries)}
          icon={<Package className="size-4" />}
        />
        <MiniStat
          label="Дууссан"
          value={formatNumber(stats.completedToday)}
          icon={<Package className="size-4" />}
        />
        <MiniStat
          label="Өнөөдрийн орлого"
          value={formatCurrency(stats.earningsToday)}
          icon={<Wallet className="size-4" />}
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Идэвхтэй хүргэлтүүд</h2>

        {activeDeliveries.length === 0 ? (
          <Card className="p-8 text-center">
            <Truck className="text-muted-foreground mx-auto size-8" />
            <p className="text-muted-foreground mt-3 text-sm">
              Одоогоор танд оноогдсон хүргэлт байхгүй байна.
            </p>
          </Card>
        ) : (
          activeDeliveries.map((delivery) => {
            const { order } = delivery;
            const address = `${order.address.district}, ${order.address.khoroo}, ${order.address.building}, ${order.address.apartment} тоот`;

            return (
              <Card key={delivery.id} className="gap-0 p-0">
                <div className="flex items-center justify-between border-b px-4 py-3">
                  <span className="font-semibold tabular-nums">
                    ЗАХИАЛГА {formatOrderNumber(order.orderNumber)}
                  </span>
                  <span className="bg-accent rounded-full px-2.5 py-1 text-xs font-medium">
                    {DELIVERY_STATUS_LABEL[delivery.status]}
                  </span>
                </div>

                <div className="space-y-3 px-4 py-3 text-sm">
                  <p className="text-muted-foreground">{order.shop.name}</p>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-muted-foreground text-xs">Хэрэглэгч</p>
                      <p className="font-medium">{order.customer.name}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Утас</p>
                      <p className="font-medium tabular-nums">
                        {formatPhone(order.customer.phone)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <MapPin className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                    <p>{address}</p>
                  </div>

                  <ul className="space-y-1">
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between"
                      >
                        <span className="truncate">{item.productName}</span>
                        <span className="text-muted-foreground tabular-nums">
                          × {item.quantity}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-center justify-between border-t pt-3">
                    <span className="text-muted-foreground">Нийт төлбөр</span>
                    <span className="text-base font-semibold tabular-nums">
                      {formatCurrency(order.totalAmount)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t px-4 py-3">
                  <a
                    href={`tel:${order.customer.phone}`}
                    className="border-input hover:bg-accent flex h-11 items-center justify-center gap-2 rounded-lg border text-sm font-medium"
                  >
                    <Phone className="size-4" />
                    Залгах
                  </a>
                  <Link
                    href={`/driver/deliveries/${delivery.id}`}
                    className="bg-primary text-primary-foreground hover:bg-primary/90 flex h-11 items-center justify-center rounded-lg text-sm font-medium"
                  >
                    Дэлгэрэнгүй
                  </Link>
                </div>
              </Card>
            );
          })
        )}
      </section>
    </div>
  );
}

function MiniStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <Card className="gap-0 p-4">
      <div className="text-muted-foreground flex items-center gap-2 text-xs">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
    </Card>
  );
}
