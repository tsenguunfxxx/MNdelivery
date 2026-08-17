"use client";

import { ErrorState } from "@/components/dashboard/error-state";

/** SHOP хэсгийн алдааны хамгаалалт (error boundary). */
export default function ShopError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState error={error} reset={reset} homeHref="/shop/dashboard" />;
}
