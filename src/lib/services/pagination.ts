export const DEFAULT_PAGE_SIZE = 10;

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

/** searchParams-аас ирсэн хуудасны дугаарыг найдвартай тоо болгоно. */
export function parsePage(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? "1", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  // Хэт том утга оруулж DB-г ачаалахаас сэргийлнэ
  return Math.min(parsed, 10_000);
}

/** Хайлтын түлхүүр үгийг цэвэрлэнэ. */
export function parseQuery(value: string | undefined): string {
  return (value ?? "").trim().slice(0, 100);
}

export function buildPaginated<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number,
): Paginated<T> {
  return {
    items,
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}
