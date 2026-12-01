import { notFound } from "next/navigation";

/**
 * Any URL under a locale that no other route matches. Without it Next falls back to its default
 * 404 outside the locale layout; with it the localized `[locale]/not-found.tsx` renders (HTTP 404).
 * Real routes always win: Next prefers static and single dynamic segments over a catch-all.
 */
export default function CatchAll() {
  notFound();
}
