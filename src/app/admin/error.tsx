"use client";

import { ErrorState } from "@/components/dashboard/error-state";

/** ADMIN хэсгийн алдааны хамгаалалт (error boundary). */
export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState error={error} reset={reset} homeHref="/admin/dashboard" />;
}
