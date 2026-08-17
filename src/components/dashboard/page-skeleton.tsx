import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Хуудас ачаалж байх үеийн араг яс.
 *
 * Server component-ийн өгөгдөл ирэхийг хүлээх зуур харагдана — хоосон
 * дэлгэц харагдахаас сэргийлж, шилжилтийг зөөлөн болгоно.
 */

type PageSkeletonProps = {
  /** Дээд талд харагдах статистик хайрцгийн тоо (0 бол харуулахгүй) */
  stats?: number;
  /** Хүснэгтийн мөрийн тоо */
  rows?: number;
};

export function PageSkeleton({ stats = 0, rows = 6 }: PageSkeletonProps) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-72" />
      </div>

      {stats > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: stats }).map((_, index) => (
            <Card key={index} className="gap-3 p-5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-3 w-20" />
            </Card>
          ))}
        </div>
      )}

      <Card className="gap-0 overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div className="flex gap-1.5">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-8 w-20 rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-9 w-56 rounded-lg" />
        </div>

        <div className="divide-y">
          {Array.from({ length: rows }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-5 py-3.5">
              <Skeleton className="h-4 w-16 shrink-0" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-4 w-24 shrink-0" />
              <Skeleton className="h-6 w-20 shrink-0 rounded-md" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

/** Жолоочийн гар утасны дэлгэцэд зориулсан хувилбар. */
export function MobileSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="space-y-4">
      <Skeleton className="h-6 w-40" />
      {Array.from({ length: cards }).map((_, index) => (
        <Card key={index} className="gap-3 p-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-20 rounded-md" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </Card>
      ))}
    </div>
  );
}
