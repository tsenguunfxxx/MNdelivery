import { Compass } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { dashboardPathForRole, getSession } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Хуудас олдсонгүй" };

/**
 * 404 — хаяг олдоогүй.
 * Нэвтэрсэн бол өөрийнх нь самбар руу, эс бөгөөс нэвтрэх хуудас руу чиглүүлнэ.
 */
export default async function NotFound() {
  const session = await getSession();
  const homeHref = session
    ? dashboardPathForRole(session.user.role)
    : "/login";

  return (
    <div className="flex min-h-svh items-center justify-center px-4">
      <Card className="w-full max-w-md items-center gap-4 p-8 text-center">
        <span className="bg-accent text-muted-foreground flex size-12 items-center justify-center rounded-2xl">
          <Compass className="size-6" />
        </span>

        <div className="space-y-1.5">
          <p className="text-muted-foreground text-4xl font-semibold tabular-nums">
            404
          </p>
          <h1 className="text-lg font-semibold">Хуудас олдсонгүй</h1>
          <p className="text-muted-foreground text-sm">
            Таны хайсан хуудас байхгүй, эсвэл устгагдсан байна.
          </p>
        </div>

        <Button asChild>
          <Link href={homeHref}>
            {session ? "Хянах самбар руу буцах" : "Нэвтрэх"}
          </Link>
        </Button>
      </Card>
    </div>
  );
}
