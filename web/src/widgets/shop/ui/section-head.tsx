// web/src/widgets/shop/ui/section-head.tsx — a shop section title with a note and an optional link on the right.
import type { ReactNode } from "react";

export type SectionHeadProps = { title: string; note?: string; right?: ReactNode };

export const SectionHead = ({ title, note, right }: SectionHeadProps) => (
  <div className="mb-3.5 flex items-baseline justify-between gap-4">
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
      <h2 className="font-display text-xl tracking-[-0.02em] md:text-[22px]">{title}</h2>
      {note && <p className="hidden text-13 text-muted-foreground md:block">{note}</p>}
    </div>
    {right}
  </div>
);
