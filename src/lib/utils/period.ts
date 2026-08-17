/**
 * Тооцооны хугацаа — "YYYY-MM" (он/сар).
 *
 * Жолоочийн болон дэлгүүрийн тооцоо нь САР бүрээр хийгддэг тул он/сарыг
 * нэг цэгээс задлан шинжилж, бүх газарт ижил хил хязгаар ашиглана.
 *
 * ЖИЧ: Хугацааны хил нь СЕРВЕРИЙН цагийн бүсээр тооцогдоно (Монгол дахь
 * үйл ажиллагаа тул сарын эхэн/төгсгөл нь орон нутгийн цагаар тодорхойлогдох
 * нь зөв). `new Date(year, monthIndex, ...)` нь яг үүнийг хийнэ.
 */

const PERIOD_PATTERN = /^\d{4}-\d{2}$/;

/** Хамгийн эрт зөвшөөрөх он — үүнээс өмнөх утга буруу гэж үзнэ */
const MIN_YEAR = 2020;
const MAX_YEAR = 2100;

export type Period = {
  /** 2026 */
  year: number;
  /** 1-12 (хүнд ойлгомжтой дугаарлалт) */
  month: number;
  /** "2026-08" — URL болон input[type=month]-д ашиглана */
  value: string;
  /** Сарын эхний өдрийн 00:00:00.000 */
  from: Date;
  /** Сарын сүүлийн өдрийн 23:59:59.999 */
  to: Date;
  /** "2026 оны 8-р сар" */
  label: string;
};

function build(year: number, month: number): Period {
  return {
    year,
    month,
    value: `${year}-${String(month).padStart(2, "0")}`,
    from: new Date(year, month - 1, 1, 0, 0, 0, 0),
    // Дараагийн сарын 0 дэх өдөр = энэ сарын сүүлийн өдөр
    to: new Date(year, month, 0, 23, 59, 59, 999),
    label: `${year} оны ${month}-р сар`,
  };
}

/** "2026-08" → Period. Буруу утга бол `undefined`. */
export function parsePeriod(value: string | undefined): Period | undefined {
  if (!value || !PERIOD_PATTERN.test(value)) return undefined;

  const [year, month] = value.split("-").map(Number);

  if (year < MIN_YEAR || year > MAX_YEAR) return undefined;
  if (month < 1 || month > 12) return undefined;

  return build(year, month);
}

/** Одоогийн сар. */
export function currentPeriod(): Period {
  const now = new Date();
  return build(now.getFullYear(), now.getMonth() + 1);
}

/** Хадгалсан он/сараас Period сэргээх (DB-ээс уншсан утгад). */
export function periodOf(year: number, month: number): Period {
  return build(year, month);
}

/** "2026 оны 8-р сар" — DB-ийн он/сарыг шууд харуулахад. */
export function formatPeriod(year: number, month: number): string {
  return `${year} оны ${month}-р сар`;
}
