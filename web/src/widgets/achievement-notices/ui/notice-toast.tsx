"use client";
// web/src/widgets/achievement-notices/ui/notice-toast.tsx — one toast (design Tg51hCVTgE blocks 1, 2, 5): quiet 6 s,
// shine 8 s with the sweep and the tier ladder. The bar at the bottom is the clock: paused on hover / while held.
// Phones: swipe up closes. The title (quiet; shine on phones) or «Все ачивки» (shine, desktop) is a stretched link to the card.
import { useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { AchievementMedal } from "@/entities/achievement";
import { Coin } from "@/entities/points";
import { kicker, ladder, nextLine, TOAST_MS, type Notice } from "../lib/notice";

const PIP: Record<string, string> = { bronze: "bg-[#C98A55]", silver: "bg-[#E8EEF5]", gold: "bg-[#F7D774]", locked: "bg-surface" };
const KICKER_COLOR: Record<string, string> = { silver: "text-[#E8EEF5]", gold: "text-[#F7D774]" };

/** `onOpen`: a link to the achievements page was followed — the whole stack goes (that page marks every new one). */
export type NoticeToastProps = { notice: Notice; paused: boolean; onDone: () => void; onOpen: () => void };

export const NoticeToast = ({ notice: n, paused, onDone, onOpen }: NoticeToastProps) => {
  const t = useTranslations("achievements");
  const en = useLocale() === "en";
  const format = useFormatter();
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const startY = useRef<number | null>(null);
  const shine = n.level === "shine";
  const k = kicker(n);
  const next = nextLine(n);
  const title = (en ? n.achievement.titleEn : n.achievement.title) ?? "";
  const line = [en ? n.doneEn : n.done, next && (next.id === "nextLabel"
    ? t("notice.nextLabel", { label: (en ? next.labelEn : null) ?? next.label })
    : t(`notice.${next.id}`, { n: formatNumber(format, next.n) }))].filter(Boolean).join(". ");
  const href = `/achievements#${n.key}`;

  return (
    <div
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
      // no × (design): the timer, a swipe up or a click closes it; Esc from the links inside
      onKeyDown={(e) => {
        if (e.key === "Escape") onDone();
      }}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
      onPointerDown={(e) => { startY.current = e.clientY; }}
      onPointerUp={(e) => {
        if (startY.current !== null && e.clientY - startY.current < -30) onDone();
        startY.current = null;
      }}
      className={cn(
        "relative flex w-full touch-none items-start gap-3.5 overflow-hidden rounded-2xl border border-ink/12 bg-surface-2 py-3.5 pr-4 pl-3.5 shadow-[0_18px_50px_rgba(0,0,0,.55)] md:w-[400px] md:touch-auto",
        "motion-safe:animate-[notice-in_.25s_ease-out]",
        shine && "border-[#E8EEF5]/35 motion-safe:after:pointer-events-none motion-safe:after:absolute motion-safe:after:inset-y-0 motion-safe:after:left-0 motion-safe:after:w-[30%] motion-safe:after:animate-[notice-sweep_2.6s_ease-in-out_infinite] motion-safe:after:bg-linear-to-r motion-safe:after:from-transparent motion-safe:after:via-white/14 motion-safe:after:to-transparent",
      )}
    >
      <AchievementMedal icon={n.achievement.icon} medal={n.medal} size="lg" className="motion-safe:animate-[notice-pop_.6s_cubic-bezier(.2,.9,.3,1.2)_both]" />
      <div className="min-w-0 flex-1">
        <span className={cn("text-[11px] font-semibold tracking-[.12em] whitespace-nowrap uppercase text-brand", "medal" in k && KICKER_COLOR[k.medal])}>
          {"medal" in k ? (
            <>
              {/* phones: just the medal, like the design's banner — the full phrase wraps there */}
              <span className="hidden md:inline">{t(`notice.kicker.${k.id}`, { medal: t(`medal.${k.medal}`) })}</span>
              <span className="md:hidden">{t(`medal.${k.medal}`)}</span>
            </>
          ) : (
            t(`notice.kicker.${k.id}`)
          )}
        </span>
        {shine ? (
          // phones: the title is the banner's stretched link (the pill is hidden); desktop: the pill is
          <Link href={href} onClick={onOpen} className={cn("mt-0.5 block font-display text-[15px] font-semibold after:absolute after:inset-0 md:after:hidden", FOCUS_RING)}>{title}</Link>
        ) : (
          <Link href={href} onClick={onOpen} className={cn("mt-0.5 block font-display text-[15px] font-semibold after:absolute after:inset-0", FOCUS_RING)}>{title}</Link>
        )}
        <p className="mt-0.5 text-[12.5px] leading-snug text-muted-foreground">{line}</p>
        {shine && (
          <>
            <div aria-hidden className="mt-2 hidden gap-1 md:flex">
              {ladder(n).map((m, i) => <i key={i} className={cn("h-[5px] w-[22px] rounded-full", PIP[m])} />)}
            </div>
            <Link href={href} onClick={onOpen} className={cn("mt-3 hidden h-[30px] items-center rounded-full border border-ink/14 bg-surface px-3 text-xs font-semibold after:absolute after:inset-0 md:inline-flex", FOCUS_RING)}>
              {t("notice.all")}
            </Link>
          </>
        )}
      </div>
      <span className="flex shrink-0 items-center gap-1.5 font-display text-[15px] font-bold text-live num">
        <Coin />+{formatNumber(format, n.points)}
      </span>
      <span
        aria-hidden
        onAnimationEnd={onDone}
        className="absolute bottom-0 left-0 h-[3px] w-full origin-left bg-linear-to-r from-brand to-live"
        style={{
          animation: `notice-timer ${TOAST_MS[shine ? "shine" : "quiet"]}ms linear forwards`,
          animationPlayState: paused || hover || focused ? "paused" : "running",
        }}
      />
    </div>
  );
};
