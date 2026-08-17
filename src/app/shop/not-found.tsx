import { NotFoundState } from "@/components/dashboard/not-found-state";

export default function ShopNotFound() {
  return (
    <NotFoundState
      description="Энэ бичлэг байхгүй, эсвэл өөр дэлгүүрт харьяалагдаж байна."
      homeHref="/shop/dashboard"
    />
  );
}
