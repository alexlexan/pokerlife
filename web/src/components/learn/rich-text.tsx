// Inline learn text: **bold**, [label](/learn/omaha) links and {Ah} cards (CardChip).
import { Fragment } from "react";
import { Link } from "@/i18n/navigation";
import { splitRich } from "@/lib/learn/cards";
import { CardChip } from "./card-chip";

export function RichText({ text }: { text: string }) {
  return (
    <>
      {splitRich(text).map((p, i) =>
        p.k === "card" ? (
          <CardChip key={i} code={p.v} />
        ) : p.k === "bold" ? (
          <strong key={i} className="font-semibold text-foreground">
            {p.v}
          </strong>
        ) : p.k === "link" ? (
          <Link key={i} href={p.href} className="text-brand-text underline-offset-2 hover:underline">
            {p.v}
          </Link>
        ) : (
          // plain text needs no element: the glossary index renders ~300 of these
          <Fragment key={i}>{p.v}</Fragment>
        ),
      )}
    </>
  );
}
