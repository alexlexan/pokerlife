// GET /api/learn/term-of-day/<locale> — every glossary term as {slug, en, ru, def} in that locale, prerendered at
// build. The «Термин дня» box on term pages fetches it once and picks the day's term in the browser
// (lib/learn/term-of-day.ts); the glossary index already has the terms in its props.
import { GLOSSARY } from "@/content/learn/glossary";
import { routing } from "@/i18n/routing";
import { shownRu } from "@/lib/learn/glossary-links";
import type { TermOfDayItem } from "@/lib/learn/term-of-day";
import type { Locale } from "@/lib/seo";

export const dynamicParams = false;
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const items: TermOfDayItem[] = GLOSSARY.map((t) => ({ slug: t.slug, en: t.en, ru: shownRu(t, locale), def: t.def[locale] }));
  return Response.json(items);
}
