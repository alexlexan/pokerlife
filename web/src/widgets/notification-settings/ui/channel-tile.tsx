import type { ReactNode } from "react";
import { Switch } from "./switch";

type ChannelTileProps = {
  icon: ReactNode;
  title: string;
  subtitle: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  /** Why the channel is off or unusable (under the subtitle). */
  hint?: string | null;
  /** A chip beside the title, like «Скоро». */
  chip?: string;
};

/** One of «В браузере» / «В Telegram» / «На почту»: icon and switch on top, title and subtitle below. */
export const ChannelTile = ({ icon, title, subtitle, checked, onChange, disabled, hint, chip }: ChannelTileProps) => (
  <div className="flex min-w-0 flex-col rounded-2xl border border-ink/9 bg-surface-2 p-4">
    <div className="flex items-center justify-between gap-2">
      <span className="grid size-6 place-items-center text-foreground [&_svg]:size-5" aria-hidden>
        {icon}
      </span>
      <Switch checked={checked} onChange={onChange} label={title} disabled={disabled} />
    </div>
    <span className="mt-3 flex items-center gap-2 text-15 font-semibold leading-tight">
      {title}
      {chip && (
        <span className="rounded-full border border-ink/12 px-1.5 py-px text-2xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
          {chip}
        </span>
      )}
    </span>
    <span className="mt-0.5 truncate text-13 text-muted-foreground">{subtitle}</span>
    {hint && <span className="mt-2 text-xs leading-snug text-amber-600 dark:text-amber-400">{hint}</span>}
  </div>
);
