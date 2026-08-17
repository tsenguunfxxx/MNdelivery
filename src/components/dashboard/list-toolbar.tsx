import { Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatNumber } from "@/lib/utils/format";

export type ToolbarTab = {
  /** Шүүлтүүрийн утга (URL дээр орох) */
  key: string;
  label: string;
  href: string;
  count?: number;
};

type ListToolbarProps = {
  tabs: ToolbarTab[];
  activeKey: string;
  /** Одоогийн хайлтын түлхүүр үг */
  query: string;
  searchPlaceholder: string;
  /**
   * Хайх үед хамт илгээх нуугдмал утгууд (шүүлтүүр хадгалагдана).
   * Хайлт нь GET form тул JavaScript-гүйгээр ч ажиллана.
   */
  hidden?: Record<string, string | undefined>;
  /**
   * Нэмэлт шүүлтүүрүүд (огноо, дэлгүүр, жолооч...).
   * Мөн адил GET form дотор байрлана — `FilterField` ашиглана.
   */
  filters?: ReactNode;
  /** Шүүлтүүр цэвэрлэх холбоос (идэвхтэй шүүлтүүр байвал л харагдана) */
  resetHref?: string;
};

/** Жагсаалтын дээд хэсэг: төлвийн таб + хайлт + нэмэлт шүүлтүүр. */
export function ListToolbar({
  tabs,
  activeKey,
  query,
  searchPlaceholder,
  hidden = {},
  filters,
  resetHref,
}: ListToolbarProps) {
  return (
    <form method="get" className="border-b">
      {Object.entries(hidden).map(([name, value]) =>
        value ? (
          <input key={name} type="hidden" name={name} value={value} />
        ) : null,
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex flex-wrap items-center gap-1">
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              href={tab.href}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm transition-colors",
                activeKey === tab.key
                  ? "bg-primary text-primary-foreground font-medium"
                  : "text-muted-foreground hover:bg-accent",
              )}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="ml-1.5 text-xs tabular-nums opacity-70">
                  {formatNumber(tab.count)}
                </span>
              )}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              type="search"
              name="q"
              defaultValue={query}
              placeholder={searchPlaceholder}
              className="h-9 w-56 pl-9"
            />
          </div>
          <Button type="submit" variant="secondary" className="h-9">
            Хайх
          </Button>
        </div>
      </div>

      {filters && (
        <div className="bg-accent/30 flex flex-wrap items-end gap-3 border-t px-5 py-3">
          {filters}

          <Button type="submit" size="sm" className="h-9">
            Шүүх
          </Button>

          {resetHref && (
            <Link
              href={resetHref}
              className="text-muted-foreground hover:text-foreground h-9 px-1 text-xs leading-9 underline-offset-2 hover:underline"
            >
              Цэвэрлэх
            </Link>
          )}
        </div>
      )}
    </form>
  );
}
