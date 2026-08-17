import { getSession } from "@/lib/auth/guards";
import { getShopSalesReport } from "@/lib/services/shop-settlement";
import { formatDateTime } from "@/lib/utils/format";
import { currentPeriod, parsePeriod } from "@/lib/utils/period";

/**
 * Дэлгүүрийн борлуулалтын тайланг CSV хэлбэрээр татах.
 *
 * ЖИЧ: Route handler нь layout-ын хамгаалалтад ХАМРАГДАХГҮЙ тул эрхийг
 * ЭНД өөрөө шалгана. Админ биш бол 403.
 */

/** CSV нүд — таслал, хашилт, мөр таслалтыг зөв хамгаална. */
function cell(value: string | number): string {
  const text = String(value);
  return /[",\n;]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export async function GET(request: Request) {
  const session = await getSession();

  if (!session?.user || session.user.role !== "ADMIN") {
    return new Response("Хандах эрхгүй.", { status: 403 });
  }

  const url = new URL(request.url);
  const period = parsePeriod(url.searchParams.get("month") ?? undefined) ??
    currentPeriod();

  const report = await getShopSalesReport(period);

  const rows: (string | number)[][] = [
    [
      "Дэлгүүр",
      "Утас",
      "Захиалга",
      "Барааны борлуулалт",
      "Хүргэлтийн төлбөр",
      "Хэрэглэгчээс авсан нийт",
      "Төлөв",
      "Шилжүүлсэн дүн",
      "Шилжүүлсэн огноо",
      "Гүйлгээний утга",
    ],
    ...report.rows.map((row) => [
      row.shopName,
      row.shopPhone,
      row.orderCount,
      row.salesAmount,
      row.deliveryFees,
      row.totalAmount,
      row.settlement ? "Шилжүүлсэн" : "Хүлээгдэж буй",
      row.settlement?.paidAmount ?? "",
      row.settlement ? formatDateTime(row.settlement.settledAt) : "",
      row.settlement?.reference ?? "",
    ]),
    [],
    [
      "НИЙТ",
      "",
      report.totals.orderCount,
      report.totals.salesAmount,
      report.totals.deliveryFees,
      report.totals.salesAmount + report.totals.deliveryFees,
      "",
      report.totals.paidAmount,
      "",
      "",
    ],
  ];

  const csv = rows.map((row) => row.map(cell).join(",")).join("\r\n");

  // BOM — Excel кирилл үсгийг зөв уншихад ЗААВАЛ хэрэгтэй
  const body = `﻿${csv}`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="borluulalt-${period.value}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
