import { PageSkeleton } from "@/components/dashboard/page-skeleton";

/** SHOP хуудсуудын ачаалалтын араг яс. */
export default function ShopLoading() {
  return <PageSkeleton stats={4} rows={6} />;
}
