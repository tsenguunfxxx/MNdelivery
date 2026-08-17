import type {
  DeliveryStatus,
  DriverStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductStatus,
  ShopStatus,
  UserRole,
  UserStatus,
  VehicleType,
} from "@/generated/prisma/enums";

/**
 * Enum → Монгол нэршил.
 * UI-д enum утгыг ШУУД хэвлэхгүй, зөвхөн эдгээр label-ээр харуулна.
 */

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Хүлээгдэж байна",
  ASSIGNED: "Жолоочид оноосон",
  ACCEPTED: "Хүлээн авсан",
  PICKED_UP: "Бараа хүлээн авсан",
  ON_THE_WAY: "Хүргэлтэнд гарсан",
  DELIVERED: "Хүргэгдсэн",
  PAYMENT_CONFIRMED: "Төлбөр баталгаажсан",
  COMPLETED: "Дууссан",
  CANCELLED: "Цуцлагдсан",
  FAILED: "Амжилтгүй",
  RETURNED: "Буцаагдсан",
};

/** Статус бүрийн өнгө (Tailwind class) — badge-д ашиглана. */
export const ORDER_STATUS_COLOR: Record<OrderStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-600/20",
  ASSIGNED: "bg-sky-50 text-sky-700 ring-sky-600/20",
  ACCEPTED: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  PICKED_UP: "bg-violet-50 text-violet-700 ring-violet-600/20",
  ON_THE_WAY: "bg-blue-50 text-blue-700 ring-blue-600/20",
  DELIVERED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  PAYMENT_CONFIRMED: "bg-teal-50 text-teal-700 ring-teal-600/20",
  COMPLETED: "bg-green-50 text-green-700 ring-green-600/20",
  CANCELLED: "bg-rose-50 text-rose-700 ring-rose-600/20",
  FAILED: "bg-red-50 text-red-700 ring-red-600/20",
  RETURNED: "bg-orange-50 text-orange-700 ring-orange-600/20",
};

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  ASSIGNED: "Оноогдсон",
  ACCEPTED: "Хүлээн авсан",
  PICKED_UP: "Бараа авсан",
  ON_THE_WAY: "Замд яваа",
  DELIVERED: "Хүргэгдсэн",
  COMPLETED: "Дууссан",
  CANCELLED: "Цуцлагдсан",
  FAILED: "Амжилтгүй",
  RETURNED: "Буцаагдсан",
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: "Бэлэн мөнгө",
  QPAY: "QPay",
  BANK_TRANSFER: "Банкны шилжүүлэг",
  PREPAID: "Урьдчилж төлсөн",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PENDING: "Хүлээгдэж байна",
  PAID: "Төлөгдсөн",
  FAILED: "Амжилтгүй",
  REFUNDED: "Буцаагдсан",
};

export const USER_ROLE_LABEL: Record<UserRole, string> = {
  ADMIN: "Админ",
  SHOP: "Дэлгүүр",
  DRIVER: "Жолооч",
};

export const USER_STATUS_LABEL: Record<UserStatus, string> = {
  ACTIVE: "Идэвхтэй",
  INACTIVE: "Идэвхгүй",
};

export const SHOP_STATUS_LABEL: Record<ShopStatus, string> = {
  PENDING: "Хүлээгдэж буй",
  ACTIVE: "Идэвхтэй",
  INACTIVE: "Идэвхгүй",
  REJECTED: "Татгалзсан",
};

export const SHOP_STATUS_COLOR: Record<ShopStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-amber-600/20",
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  INACTIVE: "bg-slate-50 text-slate-600 ring-slate-500/20",
  REJECTED: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export const PRODUCT_STATUS_LABEL: Record<ProductStatus, string> = {
  ACTIVE: "Идэвхтэй",
  INACTIVE: "Идэвхгүй",
};

export const DRIVER_STATUS_LABEL: Record<DriverStatus, string> = {
  AVAILABLE: "Сул",
  BUSY: "Завгүй",
  OFFLINE: "Офлайн",
  INACTIVE: "Идэвхгүй",
};

export const VEHICLE_TYPE_LABEL: Record<VehicleType, string> = {
  MOTORCYCLE: "Мотоцикл",
  CAR: "Суудлын машин",
  VAN: "Ван",
  TRUCK: "Ачааны машин",
  BICYCLE: "Дугуй",
};

/**
 * Audit үйлдлийн Монгол нэршил.
 * `action` нь DB-д чөлөөт текст тул мэдэгдэхгүй утга ирвэл өөрийг нь харуулна.
 */
export const AUDIT_ACTION_LABEL: Record<string, string> = {
  LOGIN: "Нэвтэрсэн",
  LOGOUT: "Гарсан",
  PASSWORD_CHANGED: "Нууц үг сольсон",
  SHOP_REGISTERED: "Дэлгүүр бүртгүүлэх хүсэлт",
  SHOP_APPROVED: "Дэлгүүр баталгаажуулсан",
  SHOP_REJECTED: "Дэлгүүрийн хүсэлт татгалзсан",
  SHOP_CREATED: "Дэлгүүр үүсгэсэн",
  SHOP_UPDATED: "Дэлгүүр засварласан",
  SHOP_DELETED: "Дэлгүүр устгасан",
  DRIVER_CREATED: "Жолооч үүсгэсэн",
  DRIVER_UPDATED: "Жолооч засварласан",
  DRIVER_DELETED: "Жолооч устгасан",
  USER_UPDATED: "Хэрэглэгч засварласан",
  USER_PASSWORD_RESET: "Нууц үг шинэчилсэн",
  PRICING_CREATED: "Үнэ тохируулсан",
  PRICING_UPDATED: "Үнэ өөрчилсөн",
  PRODUCT_CREATED: "Бараа нэмсэн",
  PRODUCT_UPDATED: "Бараа засварласан",
  STOCK_CHANGED: "Үлдэгдэл өөрчилсөн",
  ORDER_CREATED: "Захиалга үүсгэсэн",
  ORDER_UPDATED: "Захиалга шинэчилсэн",
  ORDER_CANCELLED: "Захиалга цуцалсан",
  ORDER_COMPLETED: "Захиалга дуусгасан",
  DRIVER_ASSIGNED: "Жолооч оноосон",
  DRIVER_ACCEPTED: "Жолооч хүлээн авсан",
  ORDER_PICKED_UP: "Бараа хүлээн авсан",
  ORDER_DELIVERED: "Хүргэлт хийсэн",
  PAYMENT_CONFIRMED: "Төлбөр баталгаажуулсан",
  DRIVER_SETTLED: "Жолоочийн тооцоо хаасан",
  DRIVER_SETTLEMENT_REVERTED: "Жолоочийн тооцоо буцаасан",
  SHOP_SETTLED: "Дэлгүүрт шилжүүлсэн",
  SHOP_SETTLEMENT_REVERTED: "Дэлгүүрийн шилжүүлэг буцаасан",
};

/** Audit бүлгийн нэршил (табны нэр). */
export const AUDIT_GROUP_LABEL: Record<string, string> = {
  ALL: "Бүгд",
  AUTH: "Нэвтрэлт",
  ORDER: "Захиалга",
  DELIVERY: "Хүргэлт",
  PAYMENT: "Төлбөр",
  INVENTORY: "Бараа",
  SETTINGS: "Тохиргоо",
};

/** Audit үйлдлийн өнгө. */
export const AUDIT_ACTION_COLOR: Record<string, string> = {
  LOGIN: "bg-slate-50 text-slate-700 ring-slate-600/20",
  LOGOUT: "bg-slate-50 text-slate-700 ring-slate-600/20",
  ORDER_CREATED: "bg-sky-50 text-sky-700 ring-sky-600/20",
  ORDER_CANCELLED: "bg-rose-50 text-rose-700 ring-rose-600/20",
  ORDER_COMPLETED: "bg-green-50 text-green-700 ring-green-600/20",
  DRIVER_ASSIGNED: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  DRIVER_ACCEPTED: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  ORDER_PICKED_UP: "bg-violet-50 text-violet-700 ring-violet-600/20",
  ORDER_DELIVERED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  PAYMENT_CONFIRMED: "bg-teal-50 text-teal-700 ring-teal-600/20",
  STOCK_CHANGED: "bg-amber-50 text-amber-700 ring-amber-600/20",
  DRIVER_SETTLED: "bg-teal-50 text-teal-700 ring-teal-600/20",
  SHOP_SETTLED: "bg-teal-50 text-teal-700 ring-teal-600/20",
  DRIVER_SETTLEMENT_REVERTED: "bg-rose-50 text-rose-700 ring-rose-600/20",
  SHOP_SETTLEMENT_REVERTED: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export const AUDIT_ACTION_COLOR_FALLBACK =
  "bg-accent text-muted-foreground ring-border";

/*
 * Хүргэлтийн бүсүүд (УБ-ын 9 дүүрэг + 21 аймгийн 330 сум) нь
 * `@/lib/utils/locations` дотор байна — жагсаалт урт тул тусад нь.
 */
