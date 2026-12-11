// Learn content blocks → React. Styles follow the desktop frames (hbV_WtO62y hold'em, gjdEIEa7nM hand rankings);
// below md grids drop to 1–2 columns and tables turn into stacked cards, as in the mobile frames.
import { useTranslations } from "next-intl";
import type { Block } from "@/content/learn/types";
import { Link } from "@/i18n/navigation";
import { specCode, specState } from "@/lib/learn/cards";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { HandRankRow } from "./hand-rank-row";
import { PlayingCard } from "./playing-card";
import { PokerTable } from "./poker-table";
import { RichText } from "./rich-text";

/** Body text of a learn page (also used for the lead and FAQ answers). */
export const PROSE = "text-[15px] leading-[1.65] text-ink/82 md:text-base md:leading-[1.7]";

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

function Caption({ text }: { text: string }) {
  return (
    <figcaption className="pb-4 text-center text-[12.5px] leading-normal text-muted-foreground">
      <RichText text={text} />
    </figcaption>
  );
}

function Cell({ n, title, text }: { n?: string; title: string; text: string }) {
  return (
    <div className={cn(PANEL, "p-3.5 md:p-4")}>
      {n && <i className="font-display text-[22px] leading-none text-brand not-italic">{n}</i>}
      <b className={cn("block text-sm font-semibold", n && "mt-2")}>{title}</b>
      <span className="mt-1 block text-[12.5px] leading-[1.45] text-muted-foreground">
        <RichText text={text} />
      </span>
    </div>
  );
}

function QuizBanner() {
  const t = useTranslations("learn.quizBanner");
  return (
    <div
      className={cn(
        "mt-5 flex flex-col gap-3.5 rounded-lg border border-brand/40 p-[18px] md:flex-row md:items-center md:gap-6 md:p-6",
        "bg-[linear-gradient(160deg,color-mix(in_srgb,var(--accent-brand)_22%,var(--surface)),var(--surface)_75%)]",
        "md:bg-[linear-gradient(100deg,color-mix(in_srgb,var(--accent-brand)_22%,var(--surface)),var(--surface)_70%)]",
      )}
    >
      <div className="flex-1">
        <b className="block font-display text-lg md:text-xl">{t("title")}</b>
        <p className="mt-1.5 text-sm leading-normal text-ink/82">{t("text")}</p>
      </div>
      <Link
        href="/learn/quiz"
        className={cn(
          "inline-flex h-11 items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-foreground transition-opacity hover:opacity-90",
          FOCUS_RING,
        )}
      >
        {t("cta")}
      </Link>
    </div>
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
        <Tag className={cn("mt-3.5 space-y-2 pl-5 marker:text-brand", b.ordered ? "list-decimal" : "list-disc", PROSE)}>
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
          <PokerTable street={b.street} pot={b.pot} board={b.board} seats={b.seats} />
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
                b.tone === "tip" && "text-live",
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
        <div className={cn("mt-5 grid gap-2.5 md:gap-3", cols(b.items.length))}>
          {b.items.map((it, i) => (
            <Cell key={i} n={it.value} title={it.title} text={it.text} />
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
      return (
        <div className="mt-4 flex flex-col gap-2 md:mt-6 md:gap-2.5">
          {b.rows.map((r, i) => (
            <HandRankRow key={i} place={i + 1} name={r.name} cards={r.cards} odds={r.odds} text={<RichText text={r.text} />} />
          ))}
        </div>
      );
    case "quizBanner":
      return <QuizBanner />;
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
