import type {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/generated/prisma/enums";
import type { OrderFilters } from "@/lib/services/order";
import { parseQuery } from "@/lib/services/pagination";
import {
  normalizeDateParam,
  parseDateFrom,
  parseDateTo,
} from "@/lib/utils/date-range";
import { ALL_LOCATIONS } from "@/lib/utils/locations";
import { parsePeriod, type Period } from "@/lib/utils/period";
import {
  readEnumParam,
  readIdParam,
  readParam,
  type SearchParams,
} from "@/lib/utils/search-params";

/**
 * Захиалгын жагсаалтын шүүлтүүрийг URL-аас уншина (§31).
 *
 * Admin болон Shop хоёулаа ашиглана. `allowShopFilter` нь ЗӨВХӨН админд
 * үнэн байна — дэлгүүрийн хэрэглэгч өөр дэлгүүрийн ID оруулаад ч
 * `listOrders` дотор session-ий shopId нь давхар хязгаарлана.
 */

export const ORDER_STATUSES: OrderStatus[] = [
  "PENDING",
  "ASSIGNED",
  "ACCEPTED",
  "PICKED_UP",
  "ON_THE_WAY",
  "DELIVERED",
  "PAYMENT_CONFIRMED",
  "COMPLETED",
  "CANCELLED",
  "FAILED",
  "RETURNED",
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
];

const PAYMENT_METHODS: PaymentMethod[] = [
  "CASH",
  "QPAY",
  "BANK_TRANSFER",
  "PREPAID",
];

export type ParsedOrderFilters = {
  /** `listOrders`/`countOrdersByStatus`-д дамжуулах */
  filters: OrderFilters;
  /** URL-д буцааж бичих цэвэрлэгдсэн утгууд */
  raw: {
    shop?: string;
    driver?: string;
    payment?: string;
    method?: string;
    district?: string;
    month?: string;
    from?: string;
    to?: string;
  };
  /** Сонгосон тооцооны сар (он/сар шүүлтүүр) */
  period?: Period;
  /** Хайлтын түлхүүр үг */
  query: string;
  /** Ямар нэг шүүлтүүр идэвхтэй эсэх */
  isActive: boolean;
};

export function parseOrderFilters(
  searchParams: SearchParams,
  { allowShopFilter }: { allowShopFilter: boolean },
): ParsedOrderFilters {
  const shop = allowShopFilter ? readIdParam(searchParams, "shop") : undefined;
  const driver = readIdParam(searchParams, "driver");
  const payment = readEnumParam(searchParams, "payment", PAYMENT_STATUSES);
  const method = readEnumParam(searchParams, "method", PAYMENT_METHODS);
  const district = readEnumParam(searchParams, "district", ALL_LOCATIONS);
  const period = parsePeriod(readParam(searchParams, "month"));
  const from = normalizeDateParam(readParam(searchParams, "from"));
  const to = normalizeDateParam(readParam(searchParams, "to"));
  const query = parseQuery(readParam(searchParams, "q"));

  const raw = {
    shop,
    driver,
    payment,
    method,
    district,
    month: period?.value,
    from,
    to,
  };

  return {
    filters: {
      filterShopId: shop,
      driverId: driver,
      paymentStatus: payment,
      paymentMethod: method,
      district,
      // Он/сар сонгосон бол тэр нь өдрийн хязгаарыг ДАРЖ бичнэ — хоёр өөр
      // хугацааны шүүлтүүр зэрэг ажиллавал үр дүн нь ойлгомжгүй болно
      from: period ? period.from : parseDateFrom(from),
      to: period ? period.to : parseDateTo(to),
    },
    raw,
    period,
    query,
    isActive: Object.values(raw).some(Boolean) || Boolean(query),
  };
}

/** Табны холбоос болон хуудаслалтад дамжуулах query параметрүүд. */
export function orderFilterParams(
  parsed: ParsedOrderFilters,
): Record<string, string | undefined> {
  return {
    q: parsed.query || undefined,
    shop: parsed.raw.shop,
    driver: parsed.raw.driver,
    payment: parsed.raw.payment,
    method: parsed.raw.method,
    district: parsed.raw.district,
    month: parsed.raw.month,
    from: parsed.raw.from,
    to: parsed.raw.to,
  };
}
