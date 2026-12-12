// Parts 2–3 append { id: "predictions", href: "/me/predictions" }, { id: "subscriptions", href: "/me/subscriptions" }.
export type MeTab = { id: "profile"; href: "/me" };

export const ME_TABS: MeTab[] = [{ id: "profile", href: "/me" }];

/** The longest tab href that prefixes the path; /me as the fallback. */
export const activeTab = (path: string): MeTab["id"] =>
  [...ME_TABS].sort((a, b) => b.href.length - a.href.length).find((t) => path === t.href || path.startsWith(`${t.href}/`))?.id ?? "profile";
