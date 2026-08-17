/**
 * Огнооны шүүлтүүр — URL дээрх "YYYY-MM-DD" утгыг Date болгож хөрвүүлнэ.
 *
 * `from` нь тухайн өдрийн 00:00:00, `to` нь 23:59:59.999 болно — ингэснээр
 * хэрэглэгч нэг өдрийг сонгоход тэр өдрийн БҮХ бичлэг багтана.
 */

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseParts(value: string): [number, number, number] | null {
  if (!DATE_PATTERN.test(value)) return null;

  const [year, month, day] = value.split("-").map(Number);

  // Утга буруу бол (ж: 2026-13-45) Date автоматаар "тонгойлгодог" тул
  // буцаад шалгаж баталгаажуулна
  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  return [year, month - 1, day];
}

/** "2026-08-01" → 2026-08-01 00:00:00.000 (эсвэл undefined) */
export function parseDateFrom(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const parts = parseParts(value);
  if (!parts) return undefined;
  return new Date(parts[0], parts[1], parts[2], 0, 0, 0, 0);
}

/** "2026-08-31" → 2026-08-31 23:59:59.999 (эсвэл undefined) */
export function parseDateTo(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const parts = parseParts(value);
  if (!parts) return undefined;
  return new Date(parts[0], parts[1], parts[2], 23, 59, 59, 999);
}

/** URL-д буцааж бичихэд ашиглах цэвэрлэгдсэн утга ("" бол undefined). */
export function normalizeDateParam(
  value: string | undefined,
): string | undefined {
  if (!value) return undefined;
  return parseParts(value) ? value : undefined;
}

/** Date → "YYYY-MM-DD" (input[type=date]-ын default утга) */
export function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
