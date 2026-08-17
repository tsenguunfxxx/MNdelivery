import { ChevronRight, MapPin, Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { requireDriver } from "@/lib/auth/guards";
import {
  type DriverDeliveryListItem,
  listDriverDeliveries,
} from "@/lib/services/delivery";
import { cn } from "@/lib/utils";
import {
  formatCurrency,
  formatDate,
  formatNumber,
  formatOrderNumber,
} from "@/lib/utils/format";
import { DELIVERY_STATUS_LABEL } from "@/lib/utils/labels";

export const metadata: Metadata = { title: "Хүргэлтүүд" };

export default async function DriverDeliveriesPage(
  props: PageProps<"/driver/deliveries">,
) {
  const { driverId } = await requireDriver();

  const searchParams = await props.searchParams;
  const scope =
    (typeof searchParams.scope === "string" ? searchParams.scope : "") ===
    "HISTORY"
      ? "HISTORY"
      : "ACTIVE";

  const deliveries = await listDriverDeliveries(driverId, scope);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-tight">Хүргэлтүүд</h1>

      {/* Таб — идэвхтэй / түүх */}
      <div className="bg-accent grid grid-cols-2 gap-1 rounded-lg p-1">
        <TabLink href="/driver/deliveries" label="Идэвхтэй" active={scope === "ACTIVE"} />
        <TabLink
          href="/driver/deliveries?scope=HISTORY"
          label="Түүх"
          active={scope === "HISTORY"}
        />
      </div>

      {deliveries.length === 0 ? (
        <Card className="p-10 text-center">
          <Package className="text-muted-foreground mx-auto size-8" />
          <p className="text-muted-foreground mt-3 text-sm">
            {scope === "ACTIVE"
              ? "Идэвхтэй хүргэлт байхгүй байна."
              : "Хүргэлтийн түүх хоосон байна."}
          </p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {deliveries.map((delivery) => (
            <li key={delivery.id}>
              <DeliveryCard delivery={delivery} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TabLink({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-md py-2 text-center text-sm transition-colors",
        active
          ? "bg-card font-medium shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}

function DeliveryCard({ delivery }: { delivery: DriverDeliveryListItem }) {
  const { order } = delivery;
  const address = order.address;

  return (
    <Link href={`/driver/deliveries/${delivery.id}`} className="block">
      <Card className="hover:bg-accent/40 gap-0 p-0 transition-colors">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <span className="font-semibold tabular-nums">
            {formatOrderNumber(order.orderNumber)}
          </span>
          <div className="flex items-center gap-2">
            <span className="bg-accent rounded-full px-2.5 py-1 text-xs font-medium">
              {DELIVERY_STATUS_LABEL[delivery.status]}
            </span>
            <ChevronRight className="text-muted-foreground size-4" />
          </div>
        </div>

        <div className="space-y-2 px-4 py-3 text-sm">
          <p className="text-muted-foreground">{order.shop.name}</p>

          <div className="flex items-start gap-2">
            <MapPin className="text-muted-foreground mt-0.5 size-4 shrink-0" />
            <p className="min-w-0">
              {address.district}, {address.khoroo}, {address.building},{" "}
              {address.apartment} тоот
            </p>
          </div>

          <div className="flex items-center justify-between border-t pt-2">
            <span className="text-muted-foreground text-xs">
              {order.customer.name} · {formatNumber(order._count.items)} бараа
            </span>
            <span className="font-medium tabular-nums">
              {formatCurrency(order.totalAmount)}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              {formatDate(delivery.assignedAt)}
            </span>
            <span className="text-success tabular-nums">
              Орлого {formatCurrency(delivery.driverEarning)}
            </span>
          </div>
        </div>
      </Card>
    </Link>
  );
}
