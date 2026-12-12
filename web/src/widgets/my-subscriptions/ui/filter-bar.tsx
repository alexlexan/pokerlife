// web/src/widgets/my-subscriptions/ui/filter-bar.tsx
"use client";

import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import { SearchField } from "@/components/ui/search-field";
import { KIND_FILTERS, type KindFilter } from "../lib/filter";

type FilterBarProps = {
  counts: Record<KindFilter, number>;
  kind: KindFilter;
  onKind: (kind: KindFilter) => void;
  query: string;
  onQuery: (query: string) => void;
};

/** Desktop: chips with counts on the left, search (300px) on the right. Mobile: search first, chips without counts, scrolling. */
export const FilterBar = ({ counts, kind, onKind, query, onQuery }: FilterBarProps) => {
  const t = useTranslations("me.subscriptions");
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-6">
      <div className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto">
        {KIND_FILTERS.map((k) => (
          <Chip key={k} active={kind === k} onClick={() => onKind(k)}>
            {t(`filters.${k}`)}
            <span className="hidden md:inline">· {counts[k]}</span>
          </Chip>
        ))}
      </div>
      <SearchField
        value={query}
        onChange={onQuery}
        placeholder={t("search")}
        className="order-first w-full md:order-none md:w-[300px] md:shrink-0"
      />
    </div>
  );
};
