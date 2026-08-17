import { MapPin, Package, Phone, Store, Truck, User } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/orders/status-badge";
import { Card } from "@/components/ui/card";
import type { OrderDetail } from "@/lib/services/order";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatOrderNumber,
  formatPhone,
} from "@/lib/utils/format";
import {
  DELIVERY_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
} from "@/lib/utils/labels";

type OrderDetailViewProps = {
  order: OrderDetail;
  /** Дэлгүүрийн нэрийг харуулах эсэх (админд хэрэгтэй) */
  showShop?: boolean;
  /** Баруун талд гарах үйлдлүүд (цуцлах, жолооч оноох гэх мэт) */
  actions?: ReactNode;
};

/** Захиалгын дэлгэрэнгүйг Admin болон Shop хоёуланд нэг загвараар харуулна. */
export function OrderDetailView({
  order,
  showShop = false,
  actions,
}: OrderDetailViewProps) {
  const address = order.address;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        {/* Толгой */}
        <Card className="gap-0 p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="text-lg font-semibold tabular-nums">
                Захиалга {formatOrderNumber(order.orderNumber)}
              </h2>
              <p className="text-muted-foreground mt-0.5 text-xs">
                {formatDateTime(order.createdAt)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <PaymentStatusBadge status={order.paymentStatus} />
              <OrderStatusBadge status={order.status} />
            </div>
          </div>

          <div className="grid gap-5 p-5 sm:grid-cols-2">
            {showShop && (
              <InfoBlock
                icon={<Store className="size-4" />}
                label="Дэлгүүр"
                value={order.shop.name}
                hint={formatPhone(order.shop.phone)}
              />
            )}
            <InfoBlock
              icon={<User className="size-4" />}
              label="Хэрэглэгч"
              value={order.customer.name}
              hint={formatPhone(order.customer.phone)}
            />
            <InfoBlock
              icon={<MapPin className="size-4" />}
              label="Хүргэлтийн хаяг"
              value={`${address.district}, ${address.khoroo}`}
              hint={`${address.building}, ${address.apartment} тоот${
                address.additionalInfo ? ` · ${address.additionalInfo}` : ""
              }`}
            />
            <InfoBlock
              icon={<Phone className="size-4" />}
              label="Төлбөрийн төрөл"
              // Захиалга үүсэх үед мэдэгддэггүй — жолооч хүргэх үедээ сонгоно
              value={
                order.paymentMethod
                  ? PAYMENT_METHOD_LABEL[order.paymentMethod]
                  : "Тодорхойгүй"
              }
              hint={
                order.payment?.receivedAmount != null
                  ? `Хүлээн авсан: ${formatCurrency(order.payment.receivedAmount)}`
                  : order.paymentMethod
                    ? undefined
                    : "Жолооч хүргэх үедээ сонгоно"
              }
            />
          </div>

          {order.note && (
            <div className="bg-accent/40 border-t px-5 py-3 text-sm">
              <span className="text-muted-foreground">Тэмдэглэл: </span>
              {order.note}
            </div>
          )}

          {order.cancelReason && (
            <div className="border-destructive/20 bg-destructive/5 text-destructive border-t px-5 py-3 text-sm">
              <span className="opacity-80">Цуцлах шалтгаан: </span>
              {order.cancelReason}
            </div>
          )}
        </Card>

        {/* Бараанууд */}
        <Card className="gap-0 p-0">
          <div className="flex items-center gap-2 border-b px-5 py-4">
            <Package className="text-muted-foreground size-4" />
            <h2 className="font-medium">Захиалсан бараа</h2>
          </div>

          <ul className="divide-y">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-5 py-3 text-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="bg-accent text-muted-foreground flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg">
                    {item.product?.imageUrl ? (
                      <Image
                        src={item.product.imageUrl}
                        alt={item.productName}
                        width={80}
                        height={80}
                        className="size-full object-cover"
                      />
                    ) : (
                      <Package className="size-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.productName}</p>
                    <p className="text-muted-foreground text-xs tabular-nums">
                      {formatCurrency(item.unitPrice)} ×{" "}
                      {formatNumber(item.quantity)}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 tabular-nums">
                  {formatCurrency(item.subtotal)}
                </span>
              </li>
            ))}
          </ul>

          <div className="space-y-2 border-t px-5 py-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Барааны дүн</span>
              <span className="tabular-nums">
                {formatCurrency(order.subtotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Хүргэлтийн төлбөр</span>
              <span className="tabular-nums">
                {formatCurrency(order.deliveryFee)}
              </span>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-semibold">
              <span>Нийт төлбөр</span>
              <span className="tabular-nums">
                {formatCurrency(order.totalAmount)}
              </span>
            </div>
          </div>
        </Card>
      </div>

      <div className="space-y-4">
        {actions}

        {/* Хүргэлтийн мэдээлэл */}
        <Card className="gap-0 p-0">
          <div className="flex items-center gap-2 border-b px-5 py-4">
            <Truck className="text-muted-foreground size-4" />
            <h2 className="font-medium">Хүргэлт</h2>
          </div>

          {order.delivery ? (
            <div className="space-y-3 p-5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Жолооч</span>
                <span className="font-medium">{order.delivery.driver.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Утас</span>
                <span className="tabular-nums">
                  {formatPhone(order.delivery.driver.phone)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Төлөв</span>
                <span>{DELIVERY_STATUS_LABEL[order.delivery.status]}</span>
              </div>

              {order.delivery.proofImageUrl && (
                <a
                  href={order.delivery.proofImageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block overflow-hidden rounded-lg border"
                >
                  <Image
                    src={order.delivery.proofImageUrl}
                    alt="Хүргэлтийн баталгаа зураг"
                    width={800}
                    height={600}
                    className="h-36 w-full object-cover"
                  />
                  <span className="text-muted-foreground block px-3 py-2 text-xs">
                    Хүргэлтийн баталгаа зураг
                  </span>
                </a>
              )}

              <ul className="space-y-2 border-t pt-3 text-xs">
                <TimelineRow
                  label="Оноосон"
                  value={order.delivery.assignedAt}
                />
                <TimelineRow
                  label="Хүлээн авсан"
                  value={order.delivery.acceptedAt}
                />
                <TimelineRow
                  label="Бараа авсан"
                  value={order.delivery.pickedUpAt}
                />
                <TimelineRow
                  label="Хүргэсэн"
                  value={order.delivery.deliveredAt}
                />
                <TimelineRow
                  label="Дууссан"
                  value={order.delivery.completedAt}
                />
              </ul>
            </div>
          ) : (
            <p className="text-muted-foreground px-5 py-8 text-center text-sm">
              Жолооч оноогоогүй байна.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}

function InfoBlock({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex gap-3">
      <span className="bg-accent text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className="text-sm font-medium">{value}</p>
        {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
      </div>
    </div>
  );
}

function TimelineRow({ label, value }: { label: string; value: Date | null }) {
  return (
    <li className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={value ? "tabular-nums" : "text-muted-foreground/50"}>
        {value ? formatDateTime(value) : "—"}
      </span>
    </li>
  );
}
