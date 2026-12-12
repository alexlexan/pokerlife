// web/src/widgets/my-subscriptions/lib/filter.ts — chips, search and «Показать ещё» of the «Подписки» tab (client-side).
import type { FollowItem, FollowKind } from "@/types/api";

export type KindFilter = "ALL" | FollowKind;
export const KIND_FILTERS: KindFilter[] = ["ALL", "PLAYER", "STREAMER", "MEDIA"];

/** Cards shown before «Показать ещё»: 6 below lg, 10 from lg. */
export const FIRST_MOBILE = 6;
export const FIRST_DESKTOP = 10;

/** Lower case, ё → е, trimmed: «Фёдор» is found by «федор». */
export const searchKey = (s: string): string => s.trim().toLowerCase().replace(/ё/g, "е");

export const kindCounts = (items: FollowItem[]): Record<KindFilter, number> => ({
  ALL: items.length,
  PLAYER: items.filter((i) => i.kind === "PLAYER").length,
  STREAMER: items.filter((i) => i.kind === "STREAMER").length,
  MEDIA: items.filter((i) => i.kind === "MEDIA").length,
});

export const filterFollows = (items: FollowItem[], kind: KindFilter, query: string): FollowItem[] => {
  const q = searchKey(query);
  return items.filter(
    (i) => (kind === "ALL" || i.kind === kind) && (!q || [i.nameEn, i.nameRu].some((n) => n && searchKey(n).includes(q))),
  );
};

export const hiddenMore = (total: number) => ({
  mobile: Math.max(0, total - FIRST_MOBILE),
  desktop: Math.max(0, total - FIRST_DESKTOP),
});
