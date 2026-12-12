"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { formatMinutes, quietOptions, quietRange, usePatchNotifications } from "@/features/notification-settings";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

type QuietHoursProps = { from: number; to: number };

const SELECT = cn("h-8 rounded-lg border border-ink/12 bg-surface-2 px-2 text-13 tabular-nums", FOCUS_RING);
const LINK = cn("font-semibold text-brand-text hover:underline", FOCUS_RING);

/** «Тихий режим 00:00–09:00 · изменить»; «изменить» opens two selects (30-min steps) and «Выкл» (from == to). */
export const QuietHours = ({ from, to }: QuietHoursProps) => {
  const t = useTranslations("me.notifications.quiet");
  const patch = usePatchNotifications();
  const [open, setOpen] = useState(false);
  const id = useId();
  const range = quietRange(from, to);
  const options = quietOptions([from, to]);

  return (
    <div className="flex flex-col items-start gap-2 text-13 text-muted-foreground sm:items-end">
      <p>
        {range ? t("on", { range }) : t("off")}
        {" · "}
        <button type="button" className={LINK} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={id}>
          {open ? t("done") : t("edit")}
        </button>
      </p>
      {open && (
        <div id={id} className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5">
            {t("from")}
            <select className={SELECT} value={from} onChange={(e) => patch.mutate({ quietFrom: Number(e.target.value) })}>
              {options.map((m) => (
                <option key={m} value={m}>
                  {formatMinutes(m)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-1.5">
            {t("to")}
            <select className={SELECT} value={to} onChange={(e) => patch.mutate({ quietTo: Number(e.target.value) })}>
              {options.map((m) => (
                <option key={m} value={m}>
                  {formatMinutes(m)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!range}
            onClick={() => patch.mutate({ quietFrom: 0, quietTo: 0 })}
            className={cn("h-8 rounded-lg border border-ink/12 px-2.5 font-semibold text-foreground disabled:opacity-50", FOCUS_RING)}
          >
            {t("disable")}
          </button>
        </div>
      )}
    </div>
  );
};
