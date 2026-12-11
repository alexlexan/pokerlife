import { slugGradient } from "@/lib/derive";

type GridTileCoverProps = {
  slug: string;
  title: string;
  excerpt: string;
};

/**
 * Cover of a text-only post in the grid: the headline on the slug's gradient; without a headline (a TG caption)
 * the text itself in body type, not a heading on a gradient.
 */
export const GridTileCover = ({ slug, title, excerpt }: GridTileCoverProps) =>
  title ? (
    <span
      className="absolute inset-0 flex items-end p-3 text-left font-display text-xs font-bold leading-tight tracking-[-0.02em] text-white md:p-4 md:text-base"
      style={{ background: slugGradient(slug) }}
    >
      <span className="line-clamp-4">{title}</span>
    </span>
  ) : (
    <span className="absolute inset-0 flex items-start border border-ink/9 bg-surface p-3 text-left text-[11px] leading-snug text-foreground md:rounded-md md:p-4 md:text-sm md:leading-relaxed">
      <span className="line-clamp-6 md:line-clamp-7">{excerpt}</span>
    </span>
  );
