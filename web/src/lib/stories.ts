import type { Story } from "@/types/api";

const DAY = 24 * 60 * 60 * 1000;

/** Calendar day "YYYY-MM-DD" of a moment in the given time zone (default: the viewer's). */
export function dayKey(date: string | Date | number, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(date),
  );
}

export function storyDay(
  key: string,
  now: number,
  timeZone?: string,
): { kind: "today" | "yesterday" | "date"; date: Date } {
  const date = new Date(`${key}T00:00:00Z`);
  if (key === dayKey(now, timeZone)) return { kind: "today", date };
  if (key === dayKey(now - DAY, timeZone)) return { kind: "yesterday", date };
  return { kind: "date", date };
}

export interface StoryGroup {
  /** `${source}:${day}` — stable React key */
  key: string;
  /** player slug, or the Telegram channel when the story has no player */
  source: string;
  player: Story["player"];
  day: string;
  /** oldest first — the order they are watched in */
  stories: Story[];
  latest: number;
  seen: boolean;
  /** where opening the group starts: the first story not watched yet (all watched — 0, from the start) */
  resumeAt: number;
}

/** One group per source × calendar day. Unseen groups first, newest first inside each half. */
export function groupStories(stories: Story[], seen: ReadonlySet<string>, timeZone?: string): StoryGroup[] {
  const groups = new Map<string, StoryGroup>();
  for (const story of stories) {
    const source = story.player?.slug ?? story.tgChannelUsername ?? "pokerlife";
    const day = dayKey(story.date, timeZone);
    const key = `${source}:${day}`;
    let group = groups.get(key);
    if (!group) {
      group = { key, source, player: story.player, day, stories: [], latest: 0, seen: false, resumeAt: 0 };
      groups.set(key, group);
    }
    group.stories.push(story);
    group.latest = Math.max(group.latest, Date.parse(story.date));
  }
  const list = [...groups.values()];
  for (const g of list) {
    g.stories.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    g.seen = g.stories.every((s) => seen.has(s.id));
    g.resumeAt = Math.max(0, g.stories.findIndex((s) => !seen.has(s.id)));
  }
  return list.sort((a, b) => Number(a.seen) - Number(b.seen) || b.latest - a.latest);
}

/** Adds ids to the seen list without duplicates, keeping the newest `max`. */
export function mergeSeen(prev: string[], add: string[], max = 500): string[] {
  const merged = [...prev.filter((id) => !add.includes(id)), ...add];
  return merged.slice(-max);
}
