import type { DeliveryStatus, OrderStatus } from "@/generated/prisma/enums";
import { ORDER_STATUS_LABEL } from "@/lib/utils/labels";

/**
 * Жолоочийн "гар дээр байгаа" хүргэлтийн төлвүүд.
 *
 * DELIVERED мөн энд ОРНО — учир нь төлбөр баталгаажих хүртэл ажил дуусаагүй.
 * Ингэснээр төлбөр хүлээж буй захиалга жолоочийн идэвхтэй жагсаалтаас
 * алга болохгүй, жолооч мөн BUSY хэвээр тооцогдоно.
 */
export const ACTIVE_DELIVERY_STATUSES: DeliveryStatus[] = [
  "ASSIGNED",
  "ACCEPTED",
  "PICKED_UP",
  "ON_THE_WAY",
  "DELIVERED",
];

/** Дууссан буюу эцсийн хүргэлтийн төлвүүд */
export const FINISHED_DELIVERY_STATUSES: DeliveryStatus[] = [
  "COMPLETED",
  "FAILED",
  "RETURNED",
  "CANCELLED",
];

/**
 * Захиалгын төлвийн шилжилтийн дүрэм.
 *
 * Энд заагаагүй шилжилтийг код ямар ч тохиолдолд зөвшөөрөхгүй —
 * жишээ нь "Хүргэгдсэн" захиалгыг дахин "Хүлээгдэж байна" болгох боломжгүй.
 */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["ACCEPTED", "PENDING", "CANCELLED"],
  ACCEPTED: ["PICKED_UP", "CANCELLED"],
  PICKED_UP: ["ON_THE_WAY", "CANCELLED"],
  ON_THE_WAY: ["DELIVERED", "FAILED"],
  DELIVERED: ["PAYMENT_CONFIRMED", "FAILED"],
  PAYMENT_CONFIRMED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  FAILED: ["RETURNED", "ON_THE_WAY"],
  RETURNED: [],
};

/** Үлдэгдэл буцаах шаардлагатай эцсийн төлвүүд */
export const STOCK_RESTORING_STATUSES: OrderStatus[] = [
  "CANCELLED",
  "RETURNED",
];

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/** Зөвшөөрөгдөөгүй шилжилт бол монгол мессежтэй алдаа шиднэ. */
export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) {
    throw new Error(
      `"${ORDER_STATUS_LABEL[from]}" төлвөөс "${ORDER_STATUS_LABEL[to]}" төлөв рүү шилжих боломжгүй.`,
    );
  }
}
