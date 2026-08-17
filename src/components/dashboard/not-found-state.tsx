import { SearchX } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type NotFoundStateProps = {
  /** Юу олдоогүйг тодруулна, ж: "Захиалга" */
  title?: string;
  description?: string;
  homeHref: string;
  homeLabel?: string;
};

/** Role-ийн хүрээнд харагдах 404 (sidebar хэвээр үлдэнэ). */
export function NotFoundState({
  title = "Хуудас олдсонгүй",
  description = "Таны хайсан бичлэг байхгүй, устгагдсан, эсвэл танд хандах эрх байхгүй байна.",
  homeHref,
  homeLabel = "Хянах самбар руу буцах",
}: NotFoundStateProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md items-center gap-4 p-8 text-center">
        <span className="bg-accent text-muted-foreground flex size-12 items-center justify-center rounded-2xl">
          <SearchX className="size-6" />
        </span>

        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="text-muted-foreground text-sm">{description}</p>
        </div>

        <Button asChild>
          <Link href={homeHref}>{homeLabel}</Link>
        </Button>
      </Card>
    </div>
  );
}
