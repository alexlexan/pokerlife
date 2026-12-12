import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type AccountRowProps = {
  icon: ReactNode;
  title: string;
  /** The linked handle (with a green dot) or, unlinked, what linking gives. */
  subtitle: string;
  linked: boolean;
  /** Right side: a chip or a button. */
  action?: ReactNode;
};

/** One row of the «Аккаунты» card: an unlinked row has a dashed border. */
export const AccountRow = ({ icon, title, subtitle, linked, action }: AccountRowProps) => (
  <li
    className={cn(
      "flex items-center gap-3 rounded-2xl border bg-surface-2 p-3 pr-3.5",
      linked ? "border-ink/9" : "border-dashed border-ink/18",
    )}
  >
    <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-ink/9 bg-surface [&_svg]:size-5">
      {icon}
    </span>
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="text-15 font-semibold leading-tight">{title}</span>
      <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-13 text-muted-foreground">
        {linked && <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />}
        <span className="truncate">{subtitle}</span>
      </span>
    </span>
    {action}
  </li>
);
