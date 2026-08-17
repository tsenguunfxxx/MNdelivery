"use client";

import { ErrorState } from "@/components/dashboard/error-state";

/** DRIVER хэсгийн алдааны хамгаалалт (error boundary). */
export default function DriverError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState error={error} reset={reset} homeHref="/driver/dashboard" />;
}
