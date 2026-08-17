import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireShop } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma/client";
import { getDeliveryFeeMap } from "@/lib/services/pricing";
import { OrderForm } from "./order-form";

export const metadata: Metadata = { title: "Шинэ захиалга" };

/** Формд урьдчилж ачаалах барааны дээд тоо (хайлт client талд явна). */
const PRODUCT_LIMIT = 300;

export default async function NewOrderPage() {
  const { shopId } = await requireShop();

  const [products, feeMap] = await Promise.all([
    prisma.product.findMany({
      where: { shopId, status: "ACTIVE", stock: { gt: 0 } },
      orderBy: { name: "asc" },
      take: PRODUCT_LIMIT,
      select: {
        id: true,
        name: true,
        sku: true,
        price: true,
        stock: true,
        imageUrl: true,
      },
    }),
    getDeliveryFeeMap(shopId),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link
          href="/shop/orders"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm"
        >
          <ArrowLeft className="size-4" />
          Захиалгууд
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          Шинэ захиалга үүсгэх
        </h1>
      </div>

      <OrderForm
        products={products}
        feeByDistrict={feeMap.byDistrict}
        fallbackFee={feeMap.fallback}
      />
    </div>
  );
}
