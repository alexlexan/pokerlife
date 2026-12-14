// The ICM calculator screen (Doop «ICM-калькулятор» desktop / mobile). State — players and payouts as typed — lives in
// the query string (?s=&p=&n=, normalised by icmToQuery) and is restored from it; a broken query opens «Финалка».
// The untouched «Финалка» keeps a bare URL. xl: payouts 320px | stacks; below xl the payouts sit above the table.
"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import { pill } from "@/components/ui/pill";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useMoney } from "@/lib/learn/tools/format";
import { PRESETS, icmView, parseAmount, type IcmPlayer, type IcmState } from "@/lib/learn/tools/icm-state";
import { icmFromQuery, icmToQuery } from "@/lib/learn/tools/url";
import { cn } from "@/lib/utils";
import { IcmPayouts } from "./icm-payouts";
import { IcmStacks } from "./icm-stacks";

type Preset = keyof typeof PRESETS;
const PRESET_KEYS = Object.keys(PRESETS) as Preset[];
const DEFAULT_QUERY = icmToQuery(PRESETS.final);

export const IcmView = () => {
  const t = useTranslations("learn.tools.icm");
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { amount } = useMoney();

  // amounts are shown grouped («4 850 000»); what the user types stays as typed until the input loses focus
  const pretty = (s: IcmState): IcmState => {
    const fmt = (x: string) => {
      const n = parseAmount(x);
      return n === null ? x : amount(n);
    };
    return { players: s.players.map((p) => ({ ...p, stack: fmt(p.stack) })), payouts: s.payouts.map(fmt) };
  };
  const [state, setState] = useState<IcmState>(() => pretty(icmFromQuery(new URLSearchParams(searchParams.toString())) ?? PRESETS.final));

  // Query ← state; once the query equals the state nothing runs (the state is never re-read from the URL).
  const normal = icmToQuery(state);
  const query = normal === DEFAULT_QUERY ? "" : normal;
  const current = searchParams.toString();
  useEffect(() => {
    if (query !== current) router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [query, current, pathname, router]);

  const view = useMemo(() => icmView(state), [state]);
  const ok = "rows" in view ? view : null;
  const pool = ok ? ok.pool : state.payouts.reduce((a, x) => a + (parseAmount(x) ?? 0), 0);
  const active = PRESET_KEYS.find((k) => icmToQuery(PRESETS[k]) === normal);

  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(copyTimer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}?${normal}`);
      setCopied(true);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard denied: nothing to report, the URL is in the address bar
    }
  };

  return (
    <div className="mt-5 md:mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t("title")} className="no-scrollbar flex gap-2 overflow-x-auto">
          {PRESET_KEYS.map((k) => (
            <Chip key={k} active={active === k} onClick={() => setState(pretty(PRESETS[k]))}>
              {t(`presets.${k}`)}
            </Chip>
          ))}
        </div>
        <button type="button" className={cn(pill({ tone: "ghost", size: "sm" }), "max-md:hidden")} onClick={copy}>
          <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
        </button>
      </div>

      <div className="mt-5 grid gap-5 md:gap-6 xl:grid-cols-[320px_minmax(0,1fr)] xl:items-start">
        <IcmPayouts
          payouts={state.payouts}
          pool={pool}
          ignored={ok?.ignored ?? []}
          rising={ok?.rising ?? []}
          onChange={(payouts) => setState((s) => ({ ...s, payouts }))}
        />
        <IcmStacks
          players={state.players}
          view={view}
          onChange={(players: IcmPlayer[]) => setState((s) => ({ ...s, players }))}
          onClear={() => setState(PRESETS.blank)}
          className="md:rounded-2xl md:border md:border-line md:bg-surface md:p-5"
        />
      </div>

      <button type="button" className={cn(pill({ tone: "ghost", size: "sm" }), "mt-4 w-full md:hidden")} onClick={copy}>
        <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
      </button>
    </div>
  );
};
