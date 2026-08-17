import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderDetailView } from "@/components/orders/order-detail-view";
import { Card } from "@/components/ui/card";
import { requireShop } from "@/lib/auth/guards";
import { getOrderDetail } from "@/lib/services/order";
import { canTransition } from "@/lib/services/order-status";
import { CancelOrderButton } from "./cancel-order";

export const metadata: Metadata = { title: "Захиалгын дэлгэрэнгүй" };

export default async function ShopOrderDetailPage(
  props: PageProps<"/shop/orders/[id]">,
) {
  const { shopId } = await requireShop();
  const { id } = await props.params;

  // shopId-аар шүүсэн тул өөр дэлгүүрийн захиалгын ID оруулбал 404 буцна
  const order = await getOrderDetail(id, shopId);

  if (!order) notFound();

  const canCancel = canTransition(order.status, "CANCELLED");

  return (
    <div className="space-y-6">
      <Link
        href="/shop/orders"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="size-4" />
        Захиалгууд
      </Link>

      <OrderDetailView
        order={order}
        actions={
          canCancel ? (
            <Card className="p-5">
              <p className="text-sm font-medium">Үйлдэл</p>
              <CancelOrderButton orderId={order.id} />
            </Card>
          ) : null
        }
      />
    </div>
  );
}
