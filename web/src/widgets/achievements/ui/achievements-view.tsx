"use client";
// /achievements (design dcNNcTIh2C desktop, whC6hHSmBT mobile): header, then the sections of compact cards.
// The catalog comes from the server; my progress loads on the client (a guest sees the catalog only).
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useNow } from "@/shared/lib";
import { anniversaryDaysLeft, earnedCount, useAchievements, useMyAchievements, useShowcase } from "@/entities/achievement";
import { useSeenAt } from "../model/use-seen-at";
import { AchievementSection } from "./achievement-section";
import { AchievementsHeader } from "./achievements-header";

export const AchievementsView = () => {
  const t = useTranslations("achievements");
  const catalog = useAchievements();
  const { data: mine, isFetchedAfterMount, isSuccess, isError: mineError } = useMyAchievements();
  const { status } = useSession();
  // a signed-in user's progress not here yet: quest cards wait instead of offering «Взять» for a quest already taken
  const minePending = status === "loading" || (status === "authenticated" && !mine && !mineError);
  const showcase = useShowcase();
  const seenAt = useSeenAt(isSuccess && isFetchedAfterMount && !!catalog.data);
  const items = catalog.data?.items ?? [];
  const revealed = new Map((mine?.revealed ?? []).map((a) => [a.key, a]));
  const byKey = new Map((mine?.items ?? []).map((i) => [i.key, i]));
  const now = useNow();
  const anniversaryDays = mine && now !== null ? anniversaryDaysLeft(mine.registeredAt, now) : null;
  return (
    <div className={cn(PAGE, "pb-16 pt-6 md:pt-11")}>
      <AchievementsHeader
        total={catalog.data?.total ?? items.length}
        earned={mine ? earnedCount(items, mine.items) : null}
        showcase={showcase}
        progressError={mineError}
      />
      {catalog.data ? (
        catalog.data.sections.map((section) => (
          <AchievementSection
            key={section}
            section={section}
            items={items.filter((a) => a.section === section).map((a) => revealed.get(a.key) ?? a)}
            mine={byKey}
            seenAt={seenAt}
            anniversaryDays={anniversaryDays}
            minePending={minePending}
          />
        ))
      ) : catalog.isError ? (
        <p role="status" className="mt-8 rounded-[20px] border border-ink/9 bg-surface p-6 text-15 text-muted-foreground">
          {t("loadError")}
        </p>
      ) : (
        <div aria-hidden className="mt-8 h-[480px] animate-pulse rounded-[20px] bg-surface" />
      )}
    </div>
  );
};
