import { Wallet } from "lucide-react";
import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma/client";
import { listDeliveryPricings } from "@/lib/services/pricing";
import { cn } from "@/lib/utils";
import { formatCurrency, formatNumber } from "@/lib/utils/format";
import { PricingCreateButton, PricingRowActions } from "./pricing-actions";

export const metadata: Metadata = { title: "Тохиргоо" };

const SCOPE_LABEL = {
  DEFAULT: "Нийтлэг",
  DISTRICT: "Бүс",
  SHOP: "Дэлгүүр",
} as const;

export default async function AdminSettingsPage() {
  await requireAdmin();

  const [pricings, shops] = await Promise.all([
    listDeliveryPricings(),
    prisma.shop.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Тохиргоо</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Хүргэлтийн үнэ болон жолоочийн хувийг эндээс тогтооно
          </p>
        </div>
        <PricingCreateButton shops={shops} />
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex items-center gap-2 border-b px-5 py-4">
          <Wallet className="text-muted-foreground size-4" />
          <div>
            <h2 className="font-medium">Хүргэлтийн үнийн дүрэм</h2>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Захиалга үүсэх үед эрэмбэ хамгийн өндөр, идэвхтэй дүрэм
              хэрэглэгдэнэ
            </p>
          </div>
        </div>

        {pricings.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Wallet className="text-muted-foreground mx-auto size-8" />
            <p className="mt-3 text-sm font-medium">Дүрэм алга</p>
            <p className="text-muted-foreground mt-1 text-sm">
              Эхний үнийн дүрмээ нэмнэ үү.
            </p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Дүрэм</th>
                  <th className="px-5 py-3 font-medium">Хамрах хүрээ</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Хүргэлтийн үнэ
                  </th>
                  <th className="px-5 py-3 text-right font-medium">Жолооч</th>
                  <th className="px-5 py-3 text-right font-medium">Компани</th>
                  <th className="px-5 py-3 text-right font-medium">Эрэмбэ</th>
                  <th className="px-5 py-3 font-medium">Төлөв</th>
                  <th className="px-5 py-3 text-right font-medium">Үйлдэл</th>
                </tr>
              </thead>
              <tbody>
                {pricings.map((pricing) => (
                  <tr key={pricing.id} className="border-b last:border-0">
                    <td className="px-5 py-3 font-medium">{pricing.name}</td>
                    <td className="px-5 py-3">
                      <span className="text-muted-foreground">
                        {SCOPE_LABEL[pricing.scope]}
                      </span>
                      {(pricing.district || pricing.shopName) && (
                        <span className="ml-1.5">
                          {pricing.district ?? pricing.shopName}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatCurrency(pricing.baseFee)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      {formatCurrency(pricing.driverFee)}
                    </td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">
                      {formatCurrency(pricing.companyFee)}
                    </td>
                    <td className="text-muted-foreground px-5 py-3 text-right tabular-nums">
                      {formatNumber(pricing.priority)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset",
                          pricing.isActive
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                            : "bg-neutral-100 text-neutral-600 ring-neutral-500/20",
                        )}
                      >
                        {pricing.isActive ? "Идэвхтэй" : "Идэвхгүй"}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <PricingRowActions pricing={pricing} shops={shops} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
