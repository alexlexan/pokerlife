import type { MyCounts } from "@/types/api";

export type MeTab = {
  id: "profile" | "predictions" | "subscriptions";
  href: "/me" | "/me/predictions" | "/me/subscriptions";
  /** Key of `GET /me/counts` shown as a badge */
  count?: keyof MyCounts;
};

export const ME_TABS: MeTab[] = [
  { id: "profile", href: "/me" },
  { id: "predictions", href: "/me/predictions", count: "predictions" },
  { id: "subscriptions", href: "/me/subscriptions", count: "subscriptions" },
];

/** The longest tab href that prefixes the path; /me as the fallback. */
export const activeTab = (path: string): MeTab["id"] =>
  [...ME_TABS].sort((a, b) => b.href.length - a.href.length).find((t) => path === t.href || path.startsWith(`${t.href}/`))?.id ?? "profile";
