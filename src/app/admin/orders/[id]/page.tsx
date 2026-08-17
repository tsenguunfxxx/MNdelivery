import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderDetailView } from "@/components/orders/order-detail-view";
import { Card } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { listAssignableDrivers } from "@/lib/services/delivery";
import { getOrderDetail } from "@/lib/services/order";
import { canTransition } from "@/lib/services/order-status";
import { formatCurrency } from "@/lib/utils/format";
import { OrderAssignPanel } from "./assign-driver";

export const metadata: Metadata = { title: "Захиалгын дэлгэрэнгүй" };

export default async function AdminOrderDetailPage(
  props: PageProps<"/admin/orders/[id]">,
) {
  await requireAdmin();
  const { id } = await props.params;

  // Админ бүх дэлгүүрийн захиалгыг харна
  const order = await getOrderDetail(id, null);

  if (!order) notFound();

  const drivers = await listAssignableDrivers();

  // Жолооч хүлээж авахаас өмнө л оноох/солих боломжтой
  const canAssign =
    order.status === "PENDING" ||
    (order.status === "ASSIGNED" && order.delivery?.status === "ASSIGNED");
  const canCancel = canTransition(order.status, "CANCELLED");
  // Хүргэгдсэн боловч төлбөр баталгаажаагүй бол админ гараар баталгаажуулж болно
  const canConfirmPayment = order.status === "DELIVERED";

  return (
    <div className="space-y-6">
      <Link
        href="/admin/orders"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="size-4" />
        Захиалгууд
      </Link>

      <OrderDetailView
        order={order}
        showShop
        actions={
          <>
            <OrderAssignPanel
              orderId={order.id}
              drivers={drivers}
              currentDriverId={order.delivery?.driver.id ?? null}
              canAssign={canAssign}
              canCancel={canCancel}
              canConfirmPayment={canConfirmPayment}
              totalAmount={order.totalAmount}
            />

            <Card className="gap-0 p-0">
            <div className="border-b px-5 py-4">
              <h2 className="font-medium">Хүргэлтийн тооцоо</h2>
            </div>
            <div className="space-y-2 p-5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Хүргэлтийн төлбөр
                </span>
                <span className="tabular-nums">
                  {formatCurrency(order.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Жолоочийн хувь</span>
                <span className="tabular-nums">
                  {order.delivery
                    ? formatCurrency(order.delivery.driverEarning)
                    : "—"}
                </span>
              </div>
              <div className="flex justify-between border-t pt-2 font-medium">
                <span>Компанийн орлого</span>
                <span className="tabular-nums">
                  {order.delivery
                    ? formatCurrency(order.delivery.companyEarning)
                    : "—"}
                </span>
              </div>
              {!order.delivery && (
                <p className="text-muted-foreground pt-2 text-xs">
                  Жолооч оноогдсоны дараа тооцоо гарна.
                </p>
              )}
              </div>
            </Card>
          </>
        }
      />
    </div>
  );
}
