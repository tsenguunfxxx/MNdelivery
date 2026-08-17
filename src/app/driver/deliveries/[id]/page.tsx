import { ArrowLeft, MapPin, Navigation, Phone, Store } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { requireDriver } from "@/lib/auth/guards";
import { getDriverDelivery } from "@/lib/services/delivery";
import { isImageUploadConfigured } from "@/lib/services/upload";
import {
  formatCurrency,
  formatDateTime,
  formatOrderNumber,
  formatPhone,
} from "@/lib/utils/format";
import {
  DELIVERY_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
} from "@/lib/utils/labels";
import {
  DeliveryPrimaryAction,
  PickupChecklist,
  ProofPhotoPanel,
} from "./delivery-actions";

export const metadata: Metadata = { title: "Хүргэлт" };

export default async function DriverDeliveryDetailPage(
  props: PageProps<"/driver/deliveries/[id]">,
) {
  const { driverId } = await requireDriver();
  const { id } = await props.params;

  // driverId-аар шүүсэн тул өөр жолоочийн хүргэлт рүү хандах боломжгүй
  const delivery = await getDriverDelivery(id, driverId);

  if (!delivery) notFound();

  const { order } = delivery;
  const uploadEnabled = isImageUploadConfigured();

  // Замд гарсны дараа баталгаа зураг хавсаргах боломжтой
  const showProofPanel =
    delivery.status === "ON_THE_WAY" ||
    delivery.status === "DELIVERED" ||
    Boolean(delivery.proofImageUrl);
  const address = order.address;
  const fullAddress = `${address.district}, ${address.khoroo}, ${address.building}, ${address.apartment} тоот`;

  // Координат байхгүй үед хаягийн текстээр хайлт хийнэ (Google Maps бэлтгэл)
  const mapQuery =
    address.latitude != null && address.longitude != null
      ? `${address.latitude},${address.longitude}`
      : fullAddress;
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;

  return (
    <div className="space-y-4">
      <Link
        href="/driver/deliveries"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="size-4" />
        Хүргэлтүүд
      </Link>

      {/* Захиалгын толгой */}
      <Card className="gap-0 p-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3.5">
          <span className="text-lg font-semibold tabular-nums">
            ЗАХИАЛГА {formatOrderNumber(order.orderNumber)}
          </span>
          <span className="bg-accent rounded-full px-2.5 py-1 text-xs font-medium">
            {DELIVERY_STATUS_LABEL[delivery.status]}
          </span>
        </div>

        <div className="space-y-4 px-4 py-4 text-sm">
          <div className="flex items-start gap-3">
            <Store className="text-muted-foreground mt-0.5 size-4 shrink-0" />
            <div className="min-w-0">
              <p className="font-medium">{order.shop.name}</p>
              {order.shop.address && (
                <p className="text-muted-foreground text-xs">
                  {order.shop.address}
                </p>
              )}
            </div>
          </div>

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

          <div className="flex items-start gap-3">
            <MapPin className="text-muted-foreground mt-0.5 size-4 shrink-0" />
            <div className="min-w-0">
              <p>{fullAddress}</p>
              {address.additionalInfo && (
                <p className="text-muted-foreground text-xs">
                  {address.additionalInfo}
                </p>
              )}
            </div>
          </div>

          {order.note && (
            <div className="bg-accent/50 rounded-lg px-3 py-2 text-xs">
              <span className="text-muted-foreground">Тэмдэглэл: </span>
              {order.note}
            </div>
          )}
        </div>

        {/* Холбоо барих үйлдлүүд */}
        <div className="grid grid-cols-2 gap-2 border-t px-4 py-3">
          <a
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="border-input hover:bg-accent flex h-12 items-center justify-center gap-2 rounded-lg border text-sm font-medium"
          >
            <Navigation className="size-4" />
            ГАЗРЫН ЗУРАГ
          </a>
          <a
            href={`tel:${order.customer.phone}`}
            className="border-input hover:bg-accent flex h-12 items-center justify-center gap-2 rounded-lg border text-sm font-medium"
          >
            <Phone className="size-4" />
            ЗАЛГАХ
          </a>
        </div>
      </Card>

      {/* Бараанууд */}
      <Card className="gap-0 p-0">
        <div className="border-b px-4 py-3.5">
          <h2 className="font-medium">Бараа</h2>
          {delivery.status === "ACCEPTED" && (
            <p className="text-muted-foreground mt-0.5 text-xs">
              Бараа бүрийг дэлгүүрээс авахдаа тэмдэглэнэ үү
            </p>
          )}
        </div>

        <PickupChecklist delivery={delivery} />

        <div className="space-y-2 border-t px-4 py-3.5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Барааны дүн</span>
            <span className="tabular-nums">
              {formatCurrency(order.subtotal)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Хүргэлт</span>
            <span className="tabular-nums">
              {formatCurrency(delivery.deliveryFee)}
            </span>
          </div>
          <div className="flex justify-between border-t pt-2 text-base font-semibold">
            <span>Нийт төлбөр</span>
            <span className="tabular-nums">
              {formatCurrency(order.totalAmount)}
            </span>
          </div>
          <div className="flex justify-between pt-1">
            <span className="text-muted-foreground">Төлбөрийн төрөл</span>
            <span>
              {order.paymentMethod
                ? PAYMENT_METHOD_LABEL[order.paymentMethod]
                : "Хүргэх үед тодорхойлно"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Таны орлого</span>
            <span className="text-success font-medium tabular-nums">
              {formatCurrency(delivery.driverEarning)}
            </span>
          </div>
        </div>
      </Card>

      {showProofPanel && (
        <ProofPhotoPanel delivery={delivery} uploadEnabled={uploadEnabled} />
      )}

      {/* Үндсэн үйлдэл */}
      <DeliveryPrimaryAction delivery={delivery} />

      {delivery.failureReason && (
        <p className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-4 py-3 text-sm">
          Амжилтгүй: {delivery.failureReason}
        </p>
      )}

      {/* Цаг хугацааны бүртгэл */}
      <Card className="gap-0 p-0">
        <div className="border-b px-4 py-3.5">
          <h2 className="font-medium">Явц</h2>
        </div>
        <ul className="space-y-2 px-4 py-3.5 text-xs">
          <TimelineRow label="Оноогдсон" value={delivery.assignedAt} />
          <TimelineRow label="Хүлээн авсан" value={delivery.acceptedAt} />
          <TimelineRow label="Бараа авсан" value={delivery.pickedUpAt} />
          <TimelineRow label="Замд гарсан" value={delivery.startedAt} />
          <TimelineRow label="Хүргэсэн" value={delivery.deliveredAt} />
          <TimelineRow label="Дууссан" value={delivery.completedAt} />
        </ul>
      </Card>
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
