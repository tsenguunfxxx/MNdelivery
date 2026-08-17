import { PackageCheck, Truck } from "lucide-react";

const FEATURES = [
  "Захиалга үүсгэх, барааны үлдэгдэл автоматаар хасагдах",
  "Жолоочид захиалга оноож, хүргэлтийг бодит хугацаанд хянах",
  "Төлбөр, орлого, жолоочийн тооцоог нэг дороос харах",
];

/**
 * Нэвтрэх / бүртгүүлэх хуудсуудын зүүн талын брэнд хэсэг.
 * Зөвхөн desktop дээр харагдана.
 */
export function BrandPanel({ headline }: { headline?: string }) {
  return (
    <aside className="bg-sidebar text-sidebar-foreground relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
      <div
        aria-hidden
        className="bg-brand/25 absolute -top-32 -left-24 size-96 rounded-full blur-3xl"
      />
      <div
        aria-hidden
        className="bg-brand/15 absolute -right-24 -bottom-32 size-96 rounded-full blur-3xl"
      />

      <div className="relative flex items-center gap-3">
        <span className="bg-brand text-brand-foreground flex size-10 items-center justify-center rounded-xl">
          <Truck className="size-5" />
        </span>
        <span className="text-lg font-semibold text-white">MNDelivery</span>
      </div>

      <div className="relative max-w-md space-y-5">
        {/* Гарчиг нь заавал биш — өгөөгүй бол зөвхөн боломжуудын жагсаалт */}
        {headline && (
          <h1 className="text-3xl leading-tight font-semibold text-white">
            {headline}
          </h1>
        )}
        <ul className="space-y-3 text-sm">
          {FEATURES.map((text) => (
            <li key={text} className="flex items-start gap-3">
              <PackageCheck className="text-brand mt-0.5 size-4 shrink-0" />
              <span className="text-sidebar-foreground/85">{text}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sidebar-foreground/50 relative text-xs">
        © {new Date().getFullYear()} MNDelivery
      </p>
    </aside>
  );
}
