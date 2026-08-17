"use client";

import { AlertTriangle, RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/**
 * Алдааны хуудасны нийтлэг харагдац (error boundary).
 *
 * АЮУЛГҮЙ БАЙДАЛ: сервер талын алдааны бодит текстийг хэрэглэгчид
 * ХАРУУЛАХГҮЙ — DB-ийн бүтэц, холболтын мэдээлэл задарч болзошгүй.
 * Зөвхөн Next.js-ийн үүсгэсэн `digest` кодыг харуулж, дэлгэрэнгүйг
 * серверийн log-д үлдээнэ.
 */

type ErrorStateProps = {
  error: Error & { digest?: string };
  reset: () => void;
  /** "Буцах" товчны хаяг (тухайн role-ийн хянах самбар) */
  homeHref: string;
  homeLabel?: string;
};

export function ErrorState({
  error,
  reset,
  homeHref,
  homeLabel = "Хянах самбар руу буцах",
}: ErrorStateProps) {
  useEffect(() => {
    // Серверийн log-д бүрэн алдаа очно; browser console-д зөвхөн хөгжүүлэлтэд
    if (process.env.NODE_ENV === "development") {
      console.error(error);
    }
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="w-full max-w-md items-center gap-4 p-8 text-center">
        <span className="bg-destructive/10 text-destructive flex size-12 items-center justify-center rounded-2xl">
          <AlertTriangle className="size-6" />
        </span>

        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold">Алдаа гарлаа</h1>
          <p className="text-muted-foreground text-sm">
            Уучлаарай, хуудсыг ачаалах үед алдаа гарлаа. Дахин оролдоно уу.
          </p>
        </div>

        {error.digest && (
          <p className="text-muted-foreground/70 font-mono text-xs">
            Алдааны код: {error.digest}
          </p>
        )}

        <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
          <Button onClick={reset}>
            <RotateCw className="size-4" />
            Дахин оролдох
          </Button>
          <Button variant="secondary" asChild>
            <Link href={homeHref}>{homeLabel}</Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
