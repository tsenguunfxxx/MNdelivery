/**
 * Форматлах туслах функцууд.
 * Мөнгөн дүн бүх системд Int (₮) хэлбэрээр хадгалагддаг.
 */

const numberFormatter = new Intl.NumberFormat("mn-MN");

/** 355000 → "355,000₮" */
export function formatCurrency(amount: number): string {
  return `${numberFormatter.format(amount)}₮`;
}

/** 355000 → "355,000" (тэмдэггүй) */
export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** 10245 → "#10245" */
export function formatOrderNumber(orderNumber: number): string {
  return `#${orderNumber}`;
}

/** 2026-08-12T09:30:00Z → "2026.08.12" */
export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

/** 2026-08-12T09:30:00Z → "2026.08.12 09:30" */
export function formatDateTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${formatDate(d)} ${hours}:${minutes}`;
}

/** "99112233" → "9911-2233" */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 8) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return phone;
}
