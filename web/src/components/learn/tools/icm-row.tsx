// Doop IcmRow (cyw07p33l5) and IcmRowCompact (ct3ih1imuq): a player of the ICM table — place, name (optional,
// «Игрок N» by default), stack input, chip share, ICM in dollars and the difference with a chip chop. `row` is
// missing while the stack is empty (or fewer than two stacks are set): the row then has no numbers.
"use client";
import { useTranslations } from "next-intl";
import type { IcmPlayer, IcmRowView } from "@/lib/learn/tools/icm-state";
import { useMoney, usePct } from "@/lib/learn/tools/format";
import { cn } from "@/lib/utils";
import { AmountInput, PlaceBadge, RemoveButton, diffTone } from "./icm-inputs";

export type IcmRowProps = {
  index: number;
  player: IcmPlayer;
  row?: IcmRowView;
  lead?: boolean;
  canRemove: boolean;
  /** Prefix for the stack input's id (`${idPrefix}-${index}`), used to move focus after a removal. */
  idPrefix: string;
  onChange: (patch: Partial<IcmPlayer>) => void;
  onRemove: () => void;
};

const NAME = "w-full min-w-0 truncate rounded bg-transparent text-sm font-semibold placeholder:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

const NameInput = ({ index, player, onChange }: Pick<IcmRowProps, "index" | "player" | "onChange">) => {
  const t = useTranslations("learn.tools.icm");
  return (
    <input
      type="text"
      value={player.name}
      maxLength={24}
      placeholder={t("playerN", { n: index + 1 })}
      aria-label={t("nameLabel", { n: index + 1 })}
      onChange={(e) => onChange({ name: e.target.value })}
      className={NAME}
    />
  );
};

/** Desktop: one `<tr>` of the stacks table (columns: place, player, stack, chips, ICM, vs chip chop, remove). */
export const IcmRow = ({ index, player, row, lead, canRemove, idPrefix, onChange, onRemove }: IcmRowProps) => {
  const t = useTranslations("learn.tools.icm");
  const pct = usePct();
  const { money, diff } = useMoney();
  return (
    <tr className="group h-[52px] border-t border-line">
      <td className="pl-3">
        <PlaceBadge n={index + 1} lead={lead} />
      </td>
      <td className="pr-3">
        <NameInput index={index} player={player} onChange={onChange} />
      </td>
      <td className="pr-3">
        <AmountInput id={`${idPrefix}-${index}`} value={player.stack} onChange={(stack) => onChange({ stack })} label={t("stackLabel", { n: index + 1 })} />
      </td>
      <td className="pr-3 text-right text-13 text-muted-foreground tabular-nums">{row && pct(row.share)}</td>
      <td className="pr-3 text-right text-[17px] font-bold tracking-[-0.01em] tabular-nums">{row && money(row.icm)}</td>
      <td className={cn("text-right text-13 font-semibold tabular-nums", row && diffTone(row.diff))}>{row && diff(row.diff)}</td>
      <td className="pl-1 text-right">
        <RemoveButton
          n={index + 1}
          onClick={onRemove}
          disabled={!canRemove}
          className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
        />
      </td>
    </tr>
  );
};

/** Mobile: a list item — place, name over the stack input, ICM over «diff · share». */
export const IcmRowCompact = ({ index, player, row, lead, canRemove, idPrefix, onChange, onRemove }: IcmRowProps) => {
  const t = useTranslations("learn.tools.icm");
  const pct = usePct();
  const { money, diff } = useMoney();
  return (
    <li className="flex items-center gap-3 border-t border-line py-3 pr-2 pl-3 first:border-t-0">
      <PlaceBadge n={index + 1} lead={lead} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <NameInput index={index} player={player} onChange={onChange} />
        <AmountInput id={`${idPrefix}-${index}`} value={player.stack} onChange={(stack) => onChange({ stack })} label={t("stackLabel", { n: index + 1 })} className="max-w-[150px]" />
      </div>
      {row && (
        <div className="flex flex-none flex-col items-end gap-1 text-right tabular-nums">
          <b className="text-[17px] font-bold tracking-[-0.01em]">{money(row.icm)}</b>
          <span className="text-xs font-semibold">
            <span className={diffTone(row.diff)}>{diff(row.diff)}</span>
            <span className="text-muted-foreground"> · {pct(row.share)}</span>
          </span>
        </div>
      )}
      <RemoveButton n={index + 1} onClick={onRemove} disabled={!canRemove} className="flex-none" />
    </li>
  );
};
