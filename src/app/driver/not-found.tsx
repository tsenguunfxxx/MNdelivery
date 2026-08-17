import { NotFoundState } from "@/components/dashboard/not-found-state";

export default function DriverNotFound() {
  return (
    <NotFoundState
      description="Энэ хүргэлт байхгүй, эсвэл өөр жолоочид оноогдсон байна."
      homeHref="/driver/dashboard"
    />
  );
}
