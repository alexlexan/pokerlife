"use client";
// /learn/glossary (frame OPK4V8rqib desktop, BTQ6XumcAm mobile): search, A–Z rail, category chips with counts, terms
// grouped by letter (three masonry columns from lg), then «Термин дня» and «Чаще всего ищут». Below md the search,
// rail and chips stick under the header and the rail and chips scroll sideways.
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import type { CardSpec, GlossaryCategory, Rich } from "@/content/learn/types";
import { Link } from "@/i18n/navigation";
import { LETTERS, letterId, letterOf, matches } from "@/lib/learn/glossary-sort";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { Chip } from "@/components/ui/chip";
import { SearchField } from "@/components/ui/search-field";
import { CardChip } from "./card-chip";
import { RichText } from "./rich-text";
import { specCode } from "@/lib/learn/cards";

/** A term localized on the server: only what the index card shows. */
export interface GlossaryItem {
  slug: string;
  en: string;
  /** Russian name; empty on the English page. */
  ru: string;
  /** Russian name, always (search matches both spellings). */
  ruSearch: string;
  cat: GlossaryCategory;
  def: Rich;
  also?: string[];
  hot?: boolean;
  example?: { cards: CardSpec[]; caption: Rich };
  see: { slug: string; en: string }[];
  rules: { href: string; label: string }[];
}

export const CATEGORIES: GlossaryCategory[] = ["actions", "table", "hands", "games", "tournaments", "slang"];

/** The A–Z rail: anchors to the letter groups, letters without terms disabled. */
export function LetterRail({
  present,
  active,
  base = "",
  onPick,
  className,
  itemClassName,
}: {
  /** Letters that have terms. */
  present: readonly string[];
  active?: string;
  /** Prefix of the anchor links («/learn/glossary» from a term page). */
  base?: string;
  onPick?: (l: string) => void;
  className?: string;
  itemClassName?: string;
}) {
  const t = useTranslations("learn.glossary");
  return (
    <nav aria-label={t("letters")} className={className}>
      {LETTERS.map((l) => {
        const cls = cn(
          "grid h-8 flex-none place-items-center rounded-[9px] border text-13 font-semibold whitespace-nowrap md:h-[34px] md:text-[13.5px]",
          l === "0–9" ? "px-2" : "w-8 md:w-[34px]",
          itemClassName,
        );
        if (!present.includes(l))
          return (
            <span key={l} aria-disabled className={cn(cls, "border-transparent text-muted-foreground/55")}>
              {l}
            </span>
          );
        return (
          <a
            key={l}
            href={`${base}#${letterId(l)}`}
            onClick={() => onPick?.(l)}
            aria-current={l === active ? "location" : undefined}
            className={cn(
              cls,
              FOCUS_RING,
              l === active
                ? "border-brand bg-brand text-brand-foreground"
                : "border-line bg-surface text-ink hover:border-brand/45",
            )}
          >
            {l}
          </a>
        );
      })}
    </nav>
  );
}

function TermCard({ item }: { item: GlossaryItem }) {
  const t = useTranslations("learn.glossary");
  const inline = item.example && /\{[2-9TJQKA][shdc]\}/.test(item.example.caption);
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
          className={cn("text-[15px] font-semibold hover:text-brand md:text-base", FOCUS_RING)}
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
      {item.rules.length > 0 || item.see.length > 0 ? (
        <div className="mt-2 text-xs text-muted-foreground md:mt-[7px] md:text-[12.5px]">
          {item.rules.length > 0 && (
            <>
              {t("rules")}{" "}
              {item.rules.map((r, i) => (
                <span key={r.href}>
                  {i > 0 && " · "}
                  <Link href={r.href} className="font-semibold text-brand-text hover:underline">
                    {r.label}
                  </Link>
                </span>
              ))}
              {item.see.length > 0 && " · "}
            </>
          )}
          {item.see.length > 0 && (
            <>
              {t("see")}{" "}
              {item.see.map((s, i) => (
                <span key={s.slug}>
                  {i > 0 && " · "}
                  <Link href={`/learn/glossary/${s.slug}`} className="font-semibold text-brand-text hover:underline">
                    {s.en}
                  </Link>
                </span>
              ))}
            </>
          )}
        </div>
      ) : null}
    </article>
  );
}

/** «Термин дня» box (index bottom row, term page aside). */
export function TermOfDay({ term, className }: { term: { slug: string; en: string; ru: string; def: Rich }; className?: string }) {
  const t = useTranslations("learn.glossary");
  return (
    <div className={className}>
      <span className="eyebrow">{t("termOfDay")}</span>
      <Link
        href={`/learn/glossary/${term.slug}`}
        className={cn("mt-1.5 block font-display text-[19px] hover:text-brand md:mt-2 md:text-[22px]", FOCUS_RING)}
      >
        {term.en}
      </Link>
      {term.ru && <span className="mt-0.5 block text-xs text-muted-foreground">{term.ru}</span>}
      <p className="mt-1.5 text-13 leading-[1.55] text-muted-foreground md:mt-2">
        <RichText text={term.def} />
      </p>
    </div>
  );
}

export function GlossaryView({
  items,
  termOfDay,
  popular,
}: {
  items: GlossaryItem[];
  termOfDay: { slug: string; en: string; ru: string; def: Rich };
  popular: { slug: string; en: string; ru: string }[];
}) {
  const t = useTranslations("learn");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<GlossaryCategory | null>(null);
  const [active, setActive] = useState<string | undefined>(undefined);

  const shown = useMemo(
    () => items.filter((it) => (!cat || it.cat === cat) && matches({ en: it.en, ru: it.ruSearch, also: it.also }, q)),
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
        <div
          role="group"
          aria-label={t("glossary.all")}
          className="mt-2.5 flex gap-1.5 overflow-x-auto pr-7 [mask-image:linear-gradient(90deg,#000_80%,transparent)] [scrollbar-width:none] md:mt-3.5 md:flex-wrap md:gap-2 md:overflow-visible md:pr-0 md:[mask-image:none]"
        >
          {[null, ...CATEGORIES].map((c) => (
            <Chip key={c ?? "all"} active={cat === c} onClick={() => setCat(c)}>
              {c ? t(`glossary.short.${c}`) : t("glossary.all")} · {count(c)}
            </Chip>
          ))}
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-12">
        <div className="min-w-0">
          {groups.length === 0 && <p className="mt-10 text-center text-sm text-muted-foreground">{t("glossary.empty")}</p>}
          {groups.map((g) => (
            <section
              key={g.letter}
              id={letterId(g.letter)}
              aria-label={g.letter}
              className="scroll-mt-44 md:mt-[18px] md:grid md:scroll-mt-24 md:grid-cols-[52px_minmax(0,1fr)] md:gap-3 md:border-t md:border-line md:pt-4"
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
                  <TermCard key={it.slug} item={it} />
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* «Термин дня» and «Чаще всего ищут»: under the list below lg, a sticky column beside it from lg */}
        <aside className="mt-9 grid gap-3 border-t border-line pt-7 md:grid-cols-2 lg:sticky lg:top-[92px] lg:mt-[18px] lg:grid-cols-1 lg:gap-7 lg:self-start lg:pt-4">
          <TermOfDay term={termOfDay} className="rounded-xl border border-line bg-surface p-4 md:border-0 md:bg-transparent md:p-0" />
          <div className="rounded-xl border border-line bg-surface p-4 md:border-0 md:bg-transparent md:p-0">
            <span className="eyebrow">{t("glossary.popular")}</span>
            <ol className="mt-2.5 list-decimal pl-[18px] text-[13.5px] leading-[1.9]">
              {popular.map((p) => (
                <li key={p.slug}>
                  <Link href={`/learn/glossary/${p.slug}`} className="hover:text-brand">
                    {p.en}
                  </Link>{" "}
                  {p.ru && <small className="text-xs text-muted-foreground">{p.ru}</small>}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
