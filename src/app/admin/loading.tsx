import { PageSkeleton } from "@/components/dashboard/page-skeleton";

/** ADMIN хуудсуудын ачаалалтын араг яс. */
export default function AdminLoading() {
  return <PageSkeleton stats={4} rows={8} />;
}
