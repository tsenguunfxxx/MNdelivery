import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatCardProps = {
  /** Монгол гарчиг, ж: "Өнөөдрийн нийт захиалга" */
  label: string;
  /** Аль хэдийн форматлагдсан утга, ж: "12,500,000₮" */
  value: string;
  /** Тайлбар мөр */
  hint?: string;
  icon?: ReactNode;
  className?: string;
};

/** Самбарын дээд талын тоон үзүүлэлтийн карт. */
export function StatCard({
  label,
  value,
  hint,
  icon,
  className,
}: StatCardProps) {
  return (
    <Card className={cn("gap-0 p-4 sm:p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-muted-foreground text-sm">{label}</p>
        {icon && (
          <span className="bg-accent text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
      {hint && <p className="text-muted-foreground mt-1 text-xs">{hint}</p>}
    </Card>
  );
}
