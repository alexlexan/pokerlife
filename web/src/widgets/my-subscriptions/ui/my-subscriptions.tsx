// web/src/widgets/my-subscriptions/ui/my-subscriptions.tsx
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useMyFollows, useSubscriptions } from "@/features/subscribe";
import { Link } from "@/i18n/navigation";
import { filterFollows, kindCounts, type KindFilter } from "../lib/filter";
import { FilterBar } from "./filter-bar";
import { FollowGrid, FollowGridSkeleton } from "./follow-grid";
import { Suggestions } from "./suggestions";

/** Tab «Подписки»: chips + search over my follows, the grid, then suggestions. */
export const MySubscriptions = () => {
  const t = useTranslations("me.subscriptions");
  const { data, isPending, isFetching, isError } = useMyFollows();
  // the buttons below read ["subscriptions"]; make sure it is fresh once when the tab opens
  const { refetch: refetchSubscriptions } = useSubscriptions();
  useEffect(() => {
    void refetchSubscriptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on mount
  }, []);
  const [kind, setKind] = useState<KindFilter>("ALL");
  const [query, setQuery] = useState("");
  const items = data?.items ?? [];
  const shown = filterFollows(items, kind, query);

  const body = isPending ? (
    isFetching ? (
      <FollowGridSkeleton />
    ) : null
  ) : isError ? (
    <p className="text-muted-foreground">{t("error")}</p>
  ) : items.length === 0 ? (
    <p className="text-muted-foreground">
      {t("empty")}{" "}
      <Link href="/players" className="font-semibold text-brand">
        {t("findPlayers")}
      </Link>
    </p>
  ) : shown.length === 0 ? (
    <p className="text-muted-foreground">{t("nothingFound")}</p>
  ) : (
    // a new filter or query starts collapsed again
    <FollowGrid key={`${kind}:${query}`} items={shown} />
  );

  return (
    <div className="flex flex-col gap-12">
      <section className="flex flex-col gap-5">
        {items.length > 0 && (
          <FilterBar counts={kindCounts(items)} kind={kind} onKind={setKind} query={query} onQuery={setQuery} />
        )}
        {body}
      </section>
      {data && data.suggestions.length > 0 && <Suggestions items={data.suggestions} fresh={items.length === 0} />}
    </div>
  );
};
