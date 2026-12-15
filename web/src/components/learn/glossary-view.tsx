"use client";
// /learn/glossary (frame OPK4V8rqib desktop, BTQ6XumcAm mobile): search, A–Z rail, category chips with counts, terms
// grouped by letter (three masonry columns from lg), then «Термин дня» and «Чаще всего ищут». Below md the search and
// the rail stick under the header (the rail and chips scroll sideways). `?cat=` and `?q=` preselect the filter (term
// pages link their category here) and follow it, so a filtered view can be shared.
// Page weight: the props carry each text once (see/popular/rules are slugs and hrefs resolved here), and the
// DefinedTermSet JSON-LD is built here from the items, so it is in the HTML but not again in the RSC payload.
import { useLocale, useTranslations } from "next-intl";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { CardSpec, GlossaryCategory, Rich } from "@/content/learn/types";
import { Link } from "@/i18n/navigation";
import { glossaryTermSet } from "@/lib/learn/glossary-json-ld";
import { LETTERS, letterId, letterOf, matches } from "@/lib/learn/glossary-sort";
import type { Locale } from "@/lib/seo";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { Chip } from "@/components/ui/chip";
import { SearchField } from "@/components/ui/search-field";
import { JsonLd } from "@/components/seo/json-ld";
import { CardChip } from "./card-chip";
import { LetterRail } from "./letter-rail";
import { RichText } from "./rich-text";
import { TermOfDay } from "./term-of-day";
import { specCode } from "@/lib/learn/cards";

/** A term localized on the server: only what the index card shows. */
export interface GlossaryItem {
  slug: string;
  en: string;
  /** Russian name; empty on the English page. */
  ru: string;
  /** Russian name on the English page, where `ru` is empty (search matches both spellings). */
  ruSearch?: string;
  cat: GlossaryCategory;
  def: Rich;
  also?: string[];
  hot?: boolean;
  example?: { cards: CardSpec[]; caption: Rich };
  /** Slugs of related terms (their names come from the items). */
  see?: string[];
  /** Rules pages, as hrefs into the view's `rules` labels. */
  rules?: string[];
}

export const CATEGORIES: GlossaryCategory[] = ["actions", "table", "hands", "games", "tournaments", "slang"];

function TermCard({
  item,
  names,
  ruleLabels,
}: {
  item: GlossaryItem;
  names: Map<string, GlossaryItem>;
  ruleLabels: Record<string, string>;
}) {
  const t = useTranslations("learn.glossary");
  const inline = item.example && /\{[2-9TJQKA][shdc]\}/.test(item.example.caption);
  const rules = item.rules ?? [];
  const see = (item.see ?? []).filter((s) => names.has(s));
  return (
    <article
      id={item.slug}
      className={cn(
        "mb-2 scroll-mt-44 break-inside-avoid rounded-xl border bg-surface p-3.5 md:scroll-mt-24 md:rounded-[14px] md:px-3.5 md:py-[11px]",
        item.hot
          ? "border-brand/45 md:bg-[linear-gradient(120deg,color-mix(in_srgb,var(--accent-brand)_12%,var(--surface)),var(--surface)_70%)]"
          : "border-line",
      )}
    >
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 md:gap-x-2.5">
        <Link
          href={`/learn/glossary/${item.slug}`}
          className={cn("text-[15px] font-semibold hover:text-brand-text md:text-base", FOCUS_RING)}
        >
          {item.en}
        </Link>
        {item.ru && <small className="text-xs text-muted-foreground">{item.ru}</small>}
        <em className="ml-auto text-[10px] font-semibold tracking-[0.06em] text-live-text uppercase not-italic md:text-xs-plus">
          {t(`short.${item.cat}`)}
        </em>
      </div>
      {item.also?.length ? (
        <div className="mt-[3px] text-[11.5px] text-muted-foreground">
          {t("also")} {item.also.join(", ")}
        </div>
      ) : null}
      <p className="mt-1.5 text-[13.5px] leading-[1.55] text-ink/80 md:mt-1 md:text-13 md:leading-[1.45]">
        <RichText text={item.def} />
      </p>
      {item.example && (
        <div className="mt-2 flex flex-wrap items-center gap-1 text-xs text-muted-foreground md:text-[12.5px]">
          {!inline && item.example.cards.map((c, i) => <CardChip key={i} code={specCode(c)} />)}
          <RichText text={item.example.caption} />
        </div>
      )}
      {rules.length > 0 || see.length > 0 ? (
        <div className="mt-2 text-xs text-muted-foreground md:mt-[7px] md:text-[12.5px]">
          {rules.length > 0 && (
            <>
              {t("rules")}{" "}
              {rules.map((href, i) => (
                <Fragment key={href}>
                  {i > 0 && " · "}
                  <Link href={href} className="font-semibold text-brand-text hover:underline">
                    {ruleLabels[href]}
                  </Link>
                </Fragment>
              ))}
              {see.length > 0 && " · "}
            </>
          )}
          {see.length > 0 && (
            <>
              {t("see")}{" "}
              {see.map((slug, i) => (
                <Fragment key={slug}>
                  {i > 0 && " · "}
                  <Link href={`/learn/glossary/${slug}`} className="font-semibold text-brand-text hover:underline">
                    {names.get(slug)!.en}
                  </Link>
                </Fragment>
              ))}
            </>
          )}
        </div>
      ) : null}
    </article>
  );
}

const isCategory = (c: string | null): c is GlossaryCategory => CATEGORIES.includes(c as GlossaryCategory);

export function GlossaryView({
  items,
  popular,
  ruleLabels,
  seo,
}: {
  items: GlossaryItem[];
  /** Slugs of «Чаще всего ищут». */
  popular: string[];
  /** Label of every rules page the items link to, by href. */
  ruleLabels: Record<string, string>;
  /** Name and description of the DefinedTermSet JSON-LD. */
  seo: { name: string; description: string };
}) {
  const t = useTranslations("learn");
  const locale = useLocale() as Locale;
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<GlossaryCategory | null>(null);
  const [active, setActive] = useState<string | undefined>(undefined);
  const names = useMemo(() => new Map(items.map((it) => [it.slug, it])), [items]);

  // The page is static: ?cat= and ?q= are read after hydration, then the URL follows the filter.
  const [fromUrl, setFromUrl] = useState(false);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const c = p.get("cat");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from the URL of a static page
    if (isCategory(c)) setCat(c);
    setQ(p.get("q") ?? "");
    setFromUrl(true);
  }, []);
  useEffect(() => {
    if (!fromUrl) return;
    const url = new URL(window.location.href);
    for (const [k, v] of [["cat", cat ?? ""], ["q", q.trim()]] as const) {
      if (v) url.searchParams.set(k, v);
      else url.searchParams.delete(k);
    }
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [fromUrl, cat, q]);

  const shown = useMemo(
    () => items.filter((it) => (!cat || it.cat === cat) && matches({ en: it.en, ru: it.ruSearch ?? it.ru, also: it.also }, q)),
    [items, cat, q],
  );
  const groups = useMemo(() => {
    const m = new Map<string, GlossaryItem[]>();
    for (const it of shown) {
      const l = letterOf(it.en);
      m.set(l, [...(m.get(l) ?? []), it]);
    }
    return LETTERS.filter((l) => m.has(l)).map((l) => ({ letter: l, items: m.get(l)! }));
  }, [shown]);
  const present = useMemo(() => groups.map((g) => g.letter), [groups]);
  const count = (c: GlossaryCategory | null) => (c ? items.filter((it) => it.cat === c).length : items.length);
  const filtered = !!cat || !!q.trim();
  const reset = () => {
    setQ("");
    setCat(null);
  };

  return (
    <div className={cn(PAGE, "pb-20")}>
      <nav aria-label={t("breadcrumb")} className="pt-4 text-xs text-muted-foreground md:pt-7 md:text-13">
        <Link href="/learn" className="hover:text-ink">
          {t("title")}
        </Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
        <span aria-current="page" className="text-ink">
          {t("glossary.title")}
        </span>
      </nav>

      <div className="mt-3 md:mt-7">
        <span className="eyebrow max-md:hidden">{t("glossary.eyebrow")}</span>
        <h1 className="text-[28px] leading-[1.1] md:mt-3 md:text-[46px] md:leading-[1.06]">{t("glossary.title")}</h1>
        <p className="mt-2.5 max-w-[680px] text-[14.5px] leading-[1.6] text-muted-foreground md:mt-3.5 md:text-[17px]">
          {t("glossary.intro")}
        </p>
      </div>

      {/* below md only the search and the rail stick (about 100 px); the chips scroll away with the intro */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 -mx-4 mt-4 border-b border-line bg-ground px-4 py-2.5 md:static md:mx-0 md:mt-6 md:border-0 md:bg-transparent md:p-0">
        <SearchField
          value={q}
          onChange={setQ}
          placeholder={t("glossary.searchPlaceholder")}
          className="md:max-w-[560px]"
        />
        <LetterRail
          present={present}
          active={active}
          onPick={setActive}
          className="mt-2.5 flex gap-1 overflow-x-auto pr-7 [mask-image:linear-gradient(90deg,#000_80%,transparent)] [scrollbar-width:none] md:mt-[22px] md:flex-wrap md:overflow-visible md:pr-0 md:[mask-image:none]"
        />
      </div>
      <div
        role="group"
        aria-label={t("glossary.all")}
        className="mt-3 flex gap-1.5 overflow-x-auto pr-7 [mask-image:linear-gradient(90deg,#000_80%,transparent)] [scrollbar-width:none] md:mt-3.5 md:flex-wrap md:gap-2 md:overflow-visible md:pr-0 md:[mask-image:none]"
      >
        {[null, ...CATEGORIES].map((c) => (
          <Chip key={c ?? "all"} active={cat === c} onClick={() => setCat(c)}>
            {c ? t(`glossary.short.${c}`) : t("glossary.all")} · {count(c)}
          </Chip>
        ))}
      </div>
      <p role="status" className="sr-only">
        {filtered ? t("glossary.count", { count: shown.length }) : ""}
      </p>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-12">
        <div className="min-w-0">
          {groups.length === 0 && (
            <div className="mt-10 text-center text-sm text-muted-foreground">
              <p>{t("glossary.empty")}</p>
              <button
                type="button"
                onClick={reset}
                className={cn("mt-3 rounded-full border border-line bg-surface px-4 py-2 font-semibold text-ink hover:border-brand/45", FOCUS_RING)}
              >
                {t("glossary.showAll")}
              </button>
            </div>
          )}
          {groups.map((g) => (
            <section
              key={g.letter}
              id={letterId(g.letter)}
              aria-label={g.letter}
              // off-screen letters skip layout and paint (~300 cards); `auto` keeps each one's last real height
              className="scroll-mt-44 [contain-intrinsic-size:auto_800px] [content-visibility:auto] md:mt-[18px] md:grid md:scroll-mt-24 md:grid-cols-[52px_minmax(0,1fr)] md:gap-3 md:border-t md:border-line md:pt-4"
            >
              <h2
                className={cn(
                  "mt-[22px] mb-2 font-display leading-none text-brand-text md:mt-0 md:mb-0",
                  g.letter === "0–9" ? "text-[28px] md:text-xl md:whitespace-nowrap" : "text-[28px] md:text-[40px]",
                )}
              >
                {g.letter}
              </h2>
              <div className="gap-2.5 md:columns-2 xl:columns-3">
                {g.items.map((it) => (
                  <TermCard key={it.slug} item={it} names={names} ruleLabels={ruleLabels} />
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* «Термин дня» and «Чаще всего ищут»: under the list below lg, a sticky column beside it from lg */}
        <aside className="mt-9 grid gap-3 border-t border-line pt-7 md:grid-cols-2 lg:sticky lg:top-[92px] lg:mt-[18px] lg:grid-cols-1 lg:gap-7 lg:self-start lg:pt-4">
          <TermOfDay pool={items} className="rounded-xl border border-line bg-surface p-4 md:border-0 md:bg-transparent md:p-0" />
          <div className="rounded-xl border border-line bg-surface p-4 md:border-0 md:bg-transparent md:p-0">
            <span className="eyebrow">{t("glossary.popular")}</span>
            <ol className="mt-2.5 list-decimal pl-[18px] text-[13.5px] leading-[1.9]">
              {popular.flatMap((slug) => names.get(slug) ?? []).map((p) => (
                <li key={p.slug}>
                  <Link href={`/learn/glossary/${p.slug}`} className="hover:text-brand-text">
                    {p.en}
                  </Link>{" "}
                  {p.ru && <small className="text-xs text-muted-foreground">{p.ru}</small>}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
      <JsonLd data={glossaryTermSet(locale, seo.name, seo.description, items)} />
    </div>
  );
}
