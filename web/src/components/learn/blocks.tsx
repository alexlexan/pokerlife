// Learn content blocks → React. Styles follow the desktop frames (hbV_WtO62y hold'em, gjdEIEa7nM hand rankings);
// below md grids drop to 1–2 columns and tables turn into stacked cards, as in the mobile frames.
import { useTranslations } from "next-intl";
import type { Block, CardSpec, VersusSide } from "@/content/learn/types";
import { Link } from "@/i18n/navigation";
import { specCode, specState } from "@/lib/learn/cards";
import { quizBannerHref } from "@/lib/learn/quiz-games";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { CardChip } from "./card-chip";
import { HandRankRow } from "./hand-rank-row";
import { PlayingCard } from "./playing-card";
import { PokerTable } from "./poker-table";
import { RichText } from "./rich-text";

/** Body text of a learn page (also used for the lead and FAQ answers). */
export const PROSE = "text-[15px] leading-[1.65] text-ink/82 md:text-base md:leading-[1.7]";

/** The brand-tinted banner frame (QuizBanner, ToolBanner): text left, CTA right from md. */
export const BANNER = cn(
  "flex flex-col gap-3.5 rounded-lg border border-brand/40 p-[18px] md:flex-row md:items-center md:gap-6 md:p-6",
  "bg-[linear-gradient(160deg,color-mix(in_srgb,var(--accent-brand)_22%,var(--surface)),var(--surface)_75%)]",
  "md:bg-[linear-gradient(100deg,color-mix(in_srgb,var(--accent-brand)_22%,var(--surface)),var(--surface)_70%)]",
);
/** The banner's call-to-action pill. */
export const BANNER_CTA = cn(
  "inline-flex h-11 items-center justify-center rounded-full bg-brand-solid px-5 text-sm font-semibold text-brand-foreground transition-opacity hover:opacity-90",
  FOCUS_RING,
);

const PANEL = "rounded-[14px] border border-line bg-surface";

// grid/steps columns by item count: 3 → one column on phones (long texts), 2/4+ → two
const COLS: Record<number, string> = {
  1: "",
  2: "grid-cols-2",
  3: "md:grid-cols-3",
  4: "grid-cols-2 md:grid-cols-4",
  5: "grid-cols-2 md:grid-cols-5",
  6: "grid-cols-2 md:grid-cols-3",
};
const cols = (n: number) => COLS[Math.min(n, 6)];
// explicit `cols` of a grid (many small cells): phones 3–4 columns, md+ the hint
const WIDE: Record<5 | 7 | 9, string> = {
  5: "grid-cols-3 md:grid-cols-5",
  7: "grid-cols-4 md:grid-cols-7",
  9: "grid-cols-3 md:grid-cols-9",
};

function Caption({ text }: { text: string }) {
  return (
    <figcaption className="pb-4 text-center text-[12.5px] leading-normal text-muted-foreground">
      <RichText text={text} />
    </figcaption>
  );
}

function Chips({ cards, className }: { cards: CardSpec[]; className?: string }) {
  return (
    <span className={cn("flex flex-none gap-[3px]", className)}>
      {cards.map((c, i) => (
        <CardChip key={i} code={specCode(c)} />
      ))}
    </span>
  );
}

function Cell({ n, title, text, cards }: { n?: string; title?: string; text: string; cards?: CardSpec[] }) {
  return (
    <div className={cn(PANEL, "p-3.5 md:p-4")}>
      {n && <i className="font-display text-[22px] leading-none text-brand-text not-italic">{n}</i>}
      {title && <b className={cn("block text-sm font-semibold", n && "mt-2")}>{title}</b>}
      {cards?.length ? <Chips cards={cards} className="mt-2" /> : null}
      <span className="mt-1 block text-[12.5px] leading-[1.45] text-muted-foreground">
        <RichText text={text} />
      </span>
    </div>
  );
}

/**
 * The quiz banner: in a page (`text` overrides the default line, `href` leads to its game's quiz, else the quiz hub)
 * and, with cards and an h2, on the learn hub.
 */
export function QuizBanner({
  text,
  title,
  href,
  cta,
  cards,
  heading = false,
  className,
}: {
  text?: string;
  title?: string;
  href?: string;
  cta?: string;
  cards?: CardSpec[];
  heading?: boolean;
  className?: string;
}) {
  const t = useTranslations("learn.quizBanner");
  const Title = heading ? "h2" : "b";
  return (
    <div
      className={cn(BANNER, "mt-5", className)}
    >
      {cards?.length ? (
        <div aria-hidden className="flex flex-none">
          {cards.map((c, i) => (
            <PlayingCard key={i} code={specCode(c)} state={specState(c)} size="sm" />
          ))}
        </div>
      ) : null}
      <div className="flex-1">
        <Title className={cn("block font-display", heading ? "text-[19px] md:text-[22px]" : "text-lg md:text-xl")}>
          {title ?? t("title")}
        </Title>
        <p className={cn("mt-1.5 text-sm leading-normal", heading ? "text-muted-foreground" : "text-ink/82")}>
          {text ?? t("text")}
        </p>
      </div>
      <Link
        href={quizBannerHref(href)}
        className={BANNER_CTA}
      >
        {cta ?? t("cta")}
      </Link>
    </div>
  );
}

function Side({ side }: { side: VersusSide }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center md:gap-2.5">
      <div className="flex flex-wrap justify-center gap-1">
        {side.cards.map((c, i) => (
          <PlayingCard key={i} code={specCode(c)} state={specState(c)} size="sm" />
        ))}
      </div>
      <b className={cn("text-13 font-semibold md:text-sm", side.win && "text-brand-text")}>{side.title}</b>
      <span className="text-xs text-muted-foreground md:text-[12.5px]">{side.note}</span>
    </div>
  );
}

function Versus({
  sep,
  sides,
  board,
  caption,
}: {
  sep: string;
  sides: [VersusSide, VersusSide];
  board: CardSpec[];
  caption?: string;
}) {
  const t = useTranslations("learn.table");
  return (
    <figure className="mt-4">
      {/* phones: the two hands one above the other (5–7 cards do not fit half a screen), side by side from md */}
      <div className={cn(PANEL, "grid items-center gap-3 rounded-lg p-4 md:grid-cols-[1fr_auto_1fr] md:gap-4 md:p-5")}>
        <Side side={sides[0]} />
        <i className="justify-self-center font-display text-sm text-muted-foreground not-italic">{sep}</i>
        <Side side={sides[1]} />
      </div>
      {board.length > 0 && (
        <figcaption className="mt-2 flex flex-wrap items-center justify-center gap-1">
          <span className="mr-1 text-xs text-muted-foreground">{t("board")}</span>
          <Chips cards={board} className="flex-wrap" />
        </figcaption>
      )}
      {caption && (
        <figcaption className="mt-3 text-center text-[12.5px] leading-normal text-muted-foreground">
          <RichText text={caption} />
        </figcaption>
      )}
    </figure>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case "p":
      return (
        <p className={cn("mt-3.5", PROSE)}>
          <RichText text={b.text} />
        </p>
      );
    case "h3":
      return <h3 className="mt-8 text-lg md:mt-9 md:text-xl">{b.text}</h3>;
    case "list": {
      const Tag = b.ordered ? "ol" : "ul";
      return (
        <Tag className={cn("mt-3.5 space-y-2 pl-5 marker:text-brand-text", b.ordered ? "list-decimal" : "list-disc", PROSE)}>
          {b.items.map((it, i) => (
            <li key={i} className="pl-1">
              <RichText text={it} />
            </li>
          ))}
        </Tag>
      );
    }
    case "cards":
      return (
        <figure className={cn(PANEL, "mt-6 rounded-lg px-4 pt-5", !b.caption && "pb-5")}>
          <div className={cn("flex flex-wrap justify-center gap-1.5 md:gap-2", b.caption && "pb-4")}>
            {b.cards.map((c, i) => (
              <PlayingCard key={i} code={specCode(c)} state={specState(c)} size={b.size ?? "md"} />
            ))}
          </div>
          {b.caption && <Caption text={b.caption} />}
        </figure>
      );
    case "table":
      return (
        <figure className="mt-5">
          <table className="hidden w-full border-collapse text-sm md:table">
            <thead>
              <tr>
                {b.head.map((h, i) => (
                  <th
                    key={i}
                    scope="col"
                    className="border-b border-line px-3 py-2.5 text-left text-xs-plus font-semibold tracking-[0.12em] text-muted-foreground uppercase last:text-right"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j} className="border-b border-line p-3 last:text-right last:tabular-nums">
                      <RichText text={c} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-col gap-2 md:hidden">
            {b.rows.map((r, i) => (
              <div key={i} className={cn(PANEL, "rounded-xl px-4 py-3")}>
                <b className="block text-[14.5px] font-semibold">
                  <RichText text={r[0]} />
                </b>
                <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-13">
                  {r.slice(1).map((c, j) => (
                    <div key={j} className="contents">
                      <dt className="text-muted-foreground">{b.head[j + 1]}</dt>
                      <dd className="text-right tabular-nums">
                        <RichText text={c} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
          {b.caption && (
            <figcaption className="mt-3 text-[12.5px] leading-normal text-muted-foreground">
              <RichText text={b.caption} />
            </figcaption>
          )}
        </figure>
      );
    case "pokerTable":
      return (
        <figure className={cn(PANEL, "mt-6 rounded-lg px-3 pt-2 pb-1 md:px-14")}>
          <PokerTable street={b.street} pot={b.pot} board={b.board} board2={b.board2} seats={b.seats} />
          {b.caption && <Caption text={b.caption} />}
        </figure>
      );
    case "callout":
      return (
        <div
          role="note"
          className={cn(
            "mt-5 rounded-xl border px-4 py-3.5 text-sm leading-[1.6] md:px-[18px] md:py-4 md:text-[14.5px]",
            b.tone === "tip" && "border-live/35 bg-live/10",
            b.tone === "warn" && "border-destructive/35 bg-destructive/10",
            b.tone === "note" && "border-line bg-surface",
          )}
        >
          {b.title && (
            <b
              className={cn(
                "font-semibold",
                b.tone === "tip" && "text-live-text",
                b.tone === "warn" && "text-destructive",
              )}
            >
              {b.title}{" "}
            </b>
          )}
          <RichText text={b.text} />
        </div>
      );
    case "grid":
      return (
        <div className={cn("mt-5 grid gap-2.5 md:gap-3", b.cols ? WIDE[b.cols] : cols(b.items.length))}>
          {b.items.map((it, i) => (
            <Cell key={i} n={it.value} title={it.title} text={it.text} cards={it.cards} />
          ))}
        </div>
      );
    case "steps":
      return (
        <div className={cn("mt-5 grid gap-2.5 md:gap-3", cols(b.items.length))}>
          {b.items.map((it, i) => (
            <Cell key={i} n={String(i + 1)} title={it.title} text={it.text} />
          ))}
        </div>
      );
    case "handRanks":
      if (b.compact)
        return (
          <div className="mt-5 grid gap-2 md:grid-cols-2">
            {b.rows.map((r, i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5">
                <em className="w-[22px] flex-none font-display text-sm text-brand-text not-italic">{i + 1}</em>
                <div className="min-w-0 flex-1">
                  <b className="block text-sm font-semibold">{r.name}</b>
                  <span className="mt-0.5 block text-xs leading-[1.35] text-muted-foreground">
                    <RichText text={r.text} />
                  </span>
                </div>
                <Chips cards={r.cards} />
              </div>
            ))}
          </div>
        );
      return (
        <div className="mt-4 flex flex-col gap-2 md:mt-6 md:gap-2.5">
          {b.rows.map((r, i) => (
            <HandRankRow key={i} place={i + 1} name={r.name} cards={r.cards} odds={r.odds} text={<RichText text={r.text} />} />
          ))}
        </div>
      );
    case "versus":
      return <Versus sep={b.sep} sides={b.sides} board={b.board} caption={b.caption} />;
    case "quotes":
      return (
        <div className="mt-3 grid gap-2 md:mt-3.5 md:gap-2.5">
          {b.items.map((q, i) => (
            <blockquote
              key={i}
              className="rounded-r-[10px] border-l-[3px] border-brand bg-surface px-3.5 py-3 text-sm leading-[1.55] text-ink/88 italic md:rounded-r-xl md:px-[18px] md:py-3.5 md:text-[15.5px] md:leading-[1.6] [&_a]:font-semibold [&_a]:not-italic"
            >
              <RichText text={q} />
            </blockquote>
          ))}
        </div>
      );
    case "quizBanner":
      return <QuizBanner title={b.title} text={b.text} href={b.href} />;
  }
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => (
        <BlockView key={i} b={b} />
      ))}
    </>
  );
}
