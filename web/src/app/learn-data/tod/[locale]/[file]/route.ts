// GET /learn-data/tod/<locale>/<n>.json — glossary term n (GLOSSARY order) as {slug, en, ru, def} in that locale,
// prerendered at build for every n (about 0.5 KB each). The «Термин дня» box on term pages computes today's n in the
// browser (lib/learn/term-of-day.ts) and fetches only that file; the glossary index already has the terms in its
// props. Outside /api/ on purpose: robots.txt blocks /api/, and crawlers that render term pages should see the term.
import { GLOSSARY } from "@/content/learn/glossary";
import { routing } from "@/i18n/routing";
import { shownRu } from "@/lib/learn/glossary-links";
import { TERM_OF_DAY_CACHE, type TermOfDayItem } from "@/lib/learn/term-of-day";
import type { Locale } from "@/lib/seo";

export const dynamicParams = false;
export function generateStaticParams() {
  return routing.locales.flatMap((locale) => GLOSSARY.map((_, n) => ({ locale, file: `${n}.json` })));
}

export async function GET(_req: Request, { params }: { params: Promise<{ locale: string; file: string }> }) {
  const { locale, file } = await params;
  const t = GLOSSARY[Number(file.replace(/\.json$/, ""))];
  if (!t) return new Response(null, { status: 404 });
  const item: TermOfDayItem = { slug: t.slug, en: t.en, ru: shownRu(t, locale as Locale), def: t.def[locale as Locale] };
  return Response.json(item, { headers: { "Cache-Control": TERM_OF_DAY_CACHE, "X-Robots-Tag": "noindex" } });
}
