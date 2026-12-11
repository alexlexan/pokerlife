// Doop GameTile (cnlqek78s4): a game card on the learn hub — a felt with a fan of cards, meta, name and a short text.
import type { CardSpec } from "@/content/learn/types";
import { Link } from "@/i18n/navigation";
import { specCode, specState } from "@/lib/learn/cards";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { PlayingCard } from "./playing-card";

export type GameTileTone = "green" | "blue" | "red" | "violet" | "brown";

const TONE: Record<GameTileTone, string> = {
  green: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-green),var(--tile-green-lo)_70%)]",
  blue: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-blue),var(--tile-blue-lo)_70%)]",
  red: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-red),var(--tile-red-lo)_70%)]",
  violet: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-violet),var(--tile-violet-lo)_70%)]",
  brown: "bg-[radial-gradient(120%_90%_at_50%_110%,var(--tile-brown),var(--tile-brown-lo)_70%)]",
};

export function GameTile({
  href,
  tone,
  name,
  text,
  meta,
  cards,
}: {
  href: string;
  tone: GameTileTone;
  name: string;
  text: string;
  meta: string;
  cards: CardSpec[];
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface text-ink transition-colors hover:border-brand/45",
        FOCUS_RING,
      )}
    >
      <div aria-hidden className={cn("relative flex h-[150px] items-center justify-center", TONE[tone])}>
        {cards.map((c, i) => (
          <PlayingCard
            key={i}
            code={specCode(c)}
            state={specState(c)}
            className={cn("-mx-2", i % 2 === 0 ? "-rotate-7" : "translate-y-[-4px] rotate-6")}
          />
        ))}
      </div>
      <div className="px-5 pt-[18px] pb-5">
        <span className="text-xs-plus font-semibold tracking-[0.14em] text-muted-foreground uppercase">{meta}</span>
        <b className="mt-2 block font-display text-xl tracking-[-0.03em]">{name}</b>
        <p className="mt-2 text-sm leading-normal text-muted-foreground">{text}</p>
      </div>
    </Link>
  );
}
