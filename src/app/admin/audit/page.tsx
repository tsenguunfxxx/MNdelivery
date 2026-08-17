import { ScrollText, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import {
  FilterDate,
  type FilterOption,
  FilterSelect,
} from "@/components/dashboard/filter-field";
import {
  ListToolbar,
  type ToolbarTab,
} from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import { Card } from "@/components/ui/card";
import type { Prisma } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/auth/guards";
import {
  AUDIT_ACTION_GROUPS,
  type AuditActionGroup,
  type AuditLogListItem,
  countAuditLogsByGroup,
  listAuditLogs,
  parseAuditAction,
  parseAuditGroup,
} from "@/lib/services/audit";
import {
  DEFAULT_PAGE_SIZE,
  parsePage,
  parseQuery,
} from "@/lib/services/pagination";
import { cn } from "@/lib/utils";
import {
  normalizeDateParam,
  parseDateFrom,
  parseDateTo,
} from "@/lib/utils/date-range";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatOrderNumber,
} from "@/lib/utils/format";
import {
  AUDIT_ACTION_COLOR,
  AUDIT_ACTION_COLOR_FALLBACK,
  AUDIT_ACTION_LABEL,
  AUDIT_GROUP_LABEL,
  ORDER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  USER_ROLE_LABEL,
  USER_STATUS_LABEL,
} from "@/lib/utils/labels";

export const metadata: Metadata = { title: "Аудит бүртгэл" };

/** searchParams-аас нэг string утга найдвартай авах. */
function readParam(
  params: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const value = params[key];
  return typeof value === "string" ? value : undefined;
}

/** Metadata-ийн түлхүүрийн Монгол нэр. */
const META_LABEL: Record<string, string> = {
  orderNumber: "Захиалга",
  subtotal: "Барааны дүн",
  deliveryFee: "Хүргэлт",
  totalAmount: "Нийт дүн",
  amount: "Дүн",
  receivedAmount: "Хүлээн авсан",
  driverEarning: "Жолоочийн орлого",
  companyEarning: "Компанийн орлого",
  pricingRule: "Үнийн дүрэм",
  itemCount: "Барааны тоо",
  reason: "Шалтгаан",
  method: "Төрөл",
  productName: "Бараа",
  sku: "SKU",
  changeType: "Өөрчлөлт",
  previousStock: "Өмнөх үлдэгдэл",
  newStock: "Шинэ үлдэгдэл",
  quantity: "Тоо ширхэг",
  driverName: "Жолооч",
  shopName: "Дэлгүүр",
  name: "Нэр",
  email: "Имэйл",
  ownerEmail: "Хариуцагчийн имэйл",
  phone: "Утас",
  status: "Төлөв",
  district: "Хүргэх бүс",
  baseFee: "Суурь хураамж",
  driverFee: "Жолоочийн хувь",
  price: "Үнэ",
  initialStock: "Эхний үлдэгдэл",
  scope: "Хамрах хүрээ",
  role: "Эрх",
  from: "Өмнөх",
  to: "Шинэ",
  reference: "Гүйлгээний утга",
  self: "Өөрөө",
  mode: "Горим",
  // Сарын тооцоо
  period: "Тооцооны сар",
  deliveryCount: "Хүргэлтийн тоо",
  orderCount: "Захиалгын тоо",
  cashCollected: "Бэлнээр авсан",
  amountDue: "Тушаах ёстой",
  paidAmount: "Тушаасан дүн",
  salesAmount: "Барааны борлуулалт",
  deliveryFees: "Хүргэлтийн төлбөр",
  hasProofImage: "Баталгаа зурагтай",
};

/** Мөнгөн дүнгээр форматлах түлхүүрүүд. */
const MONEY_KEYS = new Set([
  "subtotal",
  "deliveryFee",
  "totalAmount",
  "amount",
  "receivedAmount",
  "driverEarning",
  "companyEarning",
  "baseFee",
  "driverFee",
  "price",
  "cashCollected",
  "amountDue",
  "paidAmount",
  "salesAmount",
  "deliveryFees",
]);

/** Уншихад хэрэггүй, зөвхөн техникийн түлхүүрүүд — мөрд харуулахгүй. */
const HIDDEN_META_KEYS = new Set([
  "bytes",
  "logoUrl",
  "proofImageUrl",
  "shopId",
]);

export default async function AdminAuditPage(props: PageProps<"/admin/audit">) {
  await requireAdmin();

  const searchParams = await props.searchParams;

  const group = parseAuditGroup(readParam(searchParams, "group"));
  const action = parseAuditAction(readParam(searchParams, "action"));
  const query = parseQuery(readParam(searchParams, "q"));
  const fromParam = normalizeDateParam(readParam(searchParams, "from"));
  const toParam = normalizeDateParam(readParam(searchParams, "to"));
  const page = parsePage(readParam(searchParams, "page"));

  const [result, counts] = await Promise.all([
    listAuditLogs({
      group,
      action,
      query,
      from: parseDateFrom(fromParam),
      to: parseDateTo(toParam),
      page,
      pageSize: DEFAULT_PAGE_SIZE,
    }),
    countAuditLogsByGroup(),
  ]);

  /** Табны холбоос — бусад шүүлтүүрийг хадгална. */
  const buildHref = (nextGroup: AuditActionGroup) => {
    const search = new URLSearchParams();
    if (nextGroup !== "ALL") search.set("group", nextGroup);
    if (query) search.set("q", query);
    if (fromParam) search.set("from", fromParam);
    if (toParam) search.set("to", toParam);
    // Бүлэг солигдвол өмнөх нарийвчилсан үйлдэл нь утгагүй болно
    if (action && (nextGroup === group || nextGroup === "ALL")) {
      search.set("action", action);
    }
    const qs = search.toString();
    return qs ? `/admin/audit?${qs}` : "/admin/audit";
  };

  const tabs: ToolbarTab[] = (
    Object.keys(AUDIT_ACTION_GROUPS) as AuditActionGroup[]
  ).map((key) => ({
    key,
    label: AUDIT_GROUP_LABEL[key],
    count: counts[key],
    href: buildHref(key),
  }));

  /** Тухайн бүлэгт хамаарах үйлдлүүд — нарийвчилсан сонголт. */
  const actionOptions: FilterOption[] = (
    group === "ALL"
      ? Object.keys(AUDIT_ACTION_LABEL)
      : AUDIT_ACTION_GROUPS[group]
  ).map((action) => ({
    value: action,
    label: AUDIT_ACTION_LABEL[action] ?? action,
  }));

  const hasFilters = Boolean(query || fromParam || toParam || action);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Аудит бүртгэл
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Системд хийгдсэн бүх чухал үйлдлийн өөрчлөгдөшгүй түүх
          </p>
        </div>

        <div className="text-muted-foreground flex items-center gap-2 text-xs">
          <ShieldCheck className="size-4" />
          Нийт {formatNumber(counts.ALL)} бичлэг
        </div>
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <ListToolbar
          tabs={tabs}
          activeKey={group}
          query={query}
          searchPlaceholder="Хэрэглэгч, үйлдэл, ID"
          hidden={{ group: group === "ALL" ? undefined : group }}
          resetHref={hasFilters ? "/admin/audit" : undefined}
          filters={
            <>
              <FilterDate
                name="from"
                label="Эхлэх огноо"
                value={fromParam ?? ""}
              />
              <FilterDate name="to" label="Дуусах огноо" value={toParam ?? ""} />
              <FilterSelect
                name="action"
                label="Үйлдэл"
                value={action ?? ""}
                options={actionOptions}
                placeholder="Бүх үйлдэл"
              />
            </>
          }
        />

        {result.items.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <ScrollText className="text-muted-foreground mx-auto size-8" />
            <p className="mt-3 text-sm font-medium">Бүртгэл олдсонгүй</p>
            <p className="text-muted-foreground mt-1 text-xs">
              Шүүлтүүрээ өөрчилж дахин оролдоно уу
            </p>
          </div>
        ) : (
          <ul className="divide-y">
            {result.items.map((log) => (
              <AuditRow key={log.id} log={log} />
            ))}
          </ul>
        )}

        {result.items.length > 0 && (
          <Pagination
            page={result.page}
            pageCount={result.pageCount}
            total={result.total}
            pageSize={result.pageSize}
            basePath="/admin/audit"
            params={{
              group: group === "ALL" ? undefined : group,
              action,
              q: query || undefined,
              from: fromParam,
              to: toParam,
            }}
          />
        )}
      </Card>
    </div>
  );
}

/** Аудитын нэг мөр: үйлдэл, хэн, хэзээ, дэлгэрэнгүй. */
function AuditRow({ log }: { log: AuditLogListItem }) {
  const entries = readMetadata(log.metadata);

  return (
    <li className="hover:bg-accent/30 flex flex-wrap items-start gap-x-4 gap-y-2 px-5 py-3.5 transition-colors">
      <span
        className={cn(
          "shrink-0 rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset",
          AUDIT_ACTION_COLOR[log.action] ?? AUDIT_ACTION_COLOR_FALLBACK,
        )}
      >
        {AUDIT_ACTION_LABEL[log.action] ?? log.action}
      </span>

      <div className="min-w-56 flex-1">
        <p className="text-sm">
          <span className="font-medium">
            {log.userName ?? "Системийн үйлдэл"}
          </span>
          {log.userRole && (
            <span className="text-muted-foreground text-xs">
              {" · "}
              {USER_ROLE_LABEL[log.userRole]}
            </span>
          )}
        </p>
        <p className="text-muted-foreground text-xs">
          {log.entityType}
          {log.entityId && (
            <span className="font-mono opacity-70"> · {log.entityId}</span>
          )}
        </p>

        {entries.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
            {entries.map(([key, value]) => (
              <span key={key} className="text-xs">
                <span className="text-muted-foreground">
                  {META_LABEL[key] ?? key}:{" "}
                </span>
                <span className="tabular-nums">{value}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
        {formatDateTime(log.createdAt)}
      </span>
    </li>
  );
}

/** JSON metadata-г харуулахад тохиромжтой [нэр, утга] хосууд болгоно. */
function readMetadata(metadata: Prisma.JsonValue): [string, string][] {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return [];
  }

  const entries: [string, string][] = [];

  for (const [key, value] of Object.entries(metadata)) {
    if (value === null || value === undefined) continue;
    if (HIDDEN_META_KEYS.has(key)) continue;

    if (typeof value === "number") {
      // Захиалгын дугаарт мянгатын таслал тавихгүй — "#10005" хэлбэртэй
      if (key === "orderNumber") {
        entries.push([key, formatOrderNumber(value)]);
        continue;
      }

      entries.push([
        key,
        MONEY_KEYS.has(key) ? formatCurrency(value) : formatNumber(value),
      ]);
      continue;
    }

    if (typeof value === "boolean") {
      entries.push([key, value ? "Тийм" : "Үгүй"]);
      continue;
    }

    if (typeof value === "string") {
      // Enum утгыг түүхий байдлаар харуулахгүй, Монгол нэрээр орлуулна
      const translated = translateMetaValue(key, value);

      // Хэт урт утга мөрийг эвдэхээс сэргийлнэ
      entries.push([
        key,
        translated.length > 60 ? `${translated.slice(0, 60)}…` : translated,
      ]);
    }
    // Гүн объект/массивыг мөрд харуулахгүй — уншихад төвөгтэй
  }

  return entries;
}

/** Үлдэгдэл өөрчлөх горим. */
const STOCK_MODE_LABEL: Record<string, string> = {
  INCREASE: "Нэмэх",
  DECREASE: "Хасах",
  SET: "Тохируулах",
};

/** Enum төрлийн metadata утгыг Монгол нэршилд хөрвүүлнэ. */
function translateMetaValue(key: string, value: string): string {
  const dictionary =
    key === "method"
      ? PAYMENT_METHOD_LABEL
      : key === "role"
        ? USER_ROLE_LABEL
        : key === "mode" || key === "changeType"
          ? STOCK_MODE_LABEL
          : key === "status"
            ? { ...ORDER_STATUS_LABEL, ...USER_STATUS_LABEL }
            : null;

  return (dictionary as Record<string, string> | null)?.[value] ?? value;
}
