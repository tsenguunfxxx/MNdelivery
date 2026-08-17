import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/utils/format";

type PaginationProps = {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  /** Одоогийн замын хаяг, ж: "/admin/shops" */
  basePath: string;
  /** Хадгалагдах шүүлтүүрүүд (q, status гэх мэт) */
  params?: Record<string, string | undefined>;
};

/**
 * Жагсаалтын хуудаслалт.
 * Server component — холбоос ашигладаг тул JS-гүйгээр ажиллана.
 */
export function Pagination({
  page,
  pageCount,
  total,
  pageSize,
  basePath,
  params = {},
}: PaginationProps) {
  const buildHref = (targetPage: number) => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value) search.set(key, value);
    }
    if (targetPage > 1) search.set("page", String(targetPage));
    const query = search.toString();
    return query ? `${basePath}?${query}` : basePath;
  };

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5">
      <p className="text-muted-foreground text-xs">
        Нийт {formatNumber(total)}-с {formatNumber(from)}–{formatNumber(to)}
      </p>

      <div className="flex items-center gap-1">
        <PageLink
          href={buildHref(page - 1)}
          disabled={page <= 1}
          label="Өмнөх"
        >
          <ChevronLeft className="size-4" />
        </PageLink>

        <span className="px-2 text-xs tabular-nums">
          {formatNumber(page)} / {formatNumber(pageCount)}
        </span>

        <PageLink
          href={buildHref(page + 1)}
          disabled={page >= pageCount}
          label="Дараах"
        >
          <ChevronRight className="size-4" />
        </PageLink>
      </div>
    </div>
  );
}

function PageLink({
  href,
  disabled,
  label,
  children,
}: {
  href: string;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) {
  const className = cn(
    "border-input flex size-8 items-center justify-center rounded-lg border text-sm transition-colors",
    disabled
      ? "text-muted-foreground/40 pointer-events-none"
      : "hover:bg-accent",
  );

  if (disabled) {
    return (
      <span className={className} aria-disabled="true" aria-label={label}>
        {children}
      </span>
    );
  }

  return (
    <Link href={href} className={className} aria-label={label}>
      {children}
    </Link>
  );
}
