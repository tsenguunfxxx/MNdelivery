import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Шүүлтүүрийн талбарууд.
 *
 * Бүгд ЖИРИЙН HTML элемент — Radix Select биш. Учир нь эдгээр нь GET form
 * дотор байрлаж, JavaScript-гүйгээр ч илгээгддэг байх ёстой.
 */

type FilterFieldProps = {
  label: string;
  htmlFor?: string;
  children: ReactNode;
};

export function FilterField({ label, htmlFor, children }: FilterFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={htmlFor}
        className="text-muted-foreground text-xs font-medium"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

const CONTROL_CLASS =
  "border-input bg-background ring-offset-background focus-visible:ring-ring h-9 rounded-lg border px-2.5 text-sm focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none";

export type FilterOption = {
  value: string;
  label: string;
};

/** Бүлэглэсэн сонголт — `<optgroup>` болно (ж: аймаг тус бүрийн сумд). */
export type FilterOptionGroup = {
  label: string;
  options: readonly FilterOption[];
};

type FilterSelectProps = {
  name: string;
  label: string;
  value: string;
  /** Энгийн жагсаалт. `groups`-тэй хамт өгвөл эхэлж энэ гарна */
  options?: readonly FilterOption[];
  /** Бүлэглэсэн жагсаалт (олон зуун сонголттой үед уншихад хялбар) */
  groups?: readonly FilterOptionGroup[];
  /** "Бүгд" сонголтын нэр (хоосон утгатай) */
  placeholder?: string;
  className?: string;
};

export function FilterSelect({
  name,
  label,
  value,
  options = [],
  groups = [],
  placeholder = "Бүгд",
  className,
}: FilterSelectProps) {
  return (
    <FilterField label={label} htmlFor={`filter-${name}`}>
      <select
        id={`filter-${name}`}
        name={name}
        defaultValue={value}
        className={cn(CONTROL_CLASS, "min-w-40", className)}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
        {groups.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </FilterField>
  );
}

type FilterDateProps = {
  name: string;
  label: string;
  value: string;
};

export function FilterDate({ name, label, value }: FilterDateProps) {
  return (
    <FilterField label={label} htmlFor={`filter-${name}`}>
      <input
        id={`filter-${name}`}
        type="date"
        name={name}
        defaultValue={value}
        className={cn(CONTROL_CLASS, "w-40 tabular-nums")}
      />
    </FilterField>
  );
}

/** Он/сар сонгох (тооцооны хугацаа). "YYYY-MM" утга илгээнэ. */
export function FilterMonth({ name, label, value }: FilterDateProps) {
  return (
    <FilterField label={label} htmlFor={`filter-${name}`}>
      <input
        id={`filter-${name}`}
        type="month"
        name={name}
        defaultValue={value}
        className={cn(CONTROL_CLASS, "w-40 tabular-nums")}
      />
    </FilterField>
  );
}
