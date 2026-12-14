"use client";
// web/src/widgets/achievement-notices/ui/notice-moment.tsx — gold, special and secret ones (design Tg51hCVTgE block 4):
// a centred window with rays and confetti, closed only by hand. Owner 2026-12-14: no «Поставить на витрину», no
// «Поделиться» — one button to the achievements page.
import { useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatNumber } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { AchievementMedal } from "@/entities/achievement";
import { Coin } from "@/entities/points";
import { kicker, type Notice } from "../lib/notice";

const CONFETTI = (
  <svg width="300" height="170" viewBox="0 0 300 170" aria-hidden className="absolute top-0 left-1/2 -ml-[150px]">
    <g fill="#F7D774"><circle cx="40" cy="40" r="3" /><circle cx="262" cy="30" r="2.5" /><circle cx="28" cy="120" r="2" /><circle cx="276" cy="130" r="3" /></g>
    <g fill="#FF3D8B"><rect x="64" y="18" width="6" height="6" rx="1" transform="rotate(20 67 21)" /><rect x="236" y="96" width="5" height="5" rx="1" transform="rotate(40 238 98)" /></g>
    <g fill="#A675FF"><rect x="250" y="62" width="6" height="6" rx="1" transform="rotate(15 253 65)" /><rect x="50" y="84" width="5" height="5" rx="1" transform="rotate(50 52 86)" /></g>
  </svg>
);

export type NoticeMomentProps = { notice: Notice | undefined; onClose: () => void };

export const NoticeMoment = ({ notice, onClose }: NoticeMomentProps) => {
  const t = useTranslations("achievements");
  const en = useLocale() === "en";
  const format = useFormatter();
  // the last notice stays drawn while the window plays its closing animation
  const [last, setLast] = useState(notice);
  if (notice && notice !== last) setLast(notice);
  const n = notice ?? last;
  // focus lands on the window itself (Esc / Tab work), not on the button: no focus ring on open
  const popupRef = useRef<HTMLDivElement>(null);
  const k = n ? kicker(n) : null;
  return (
    <Dialog open={!!notice} onOpenChange={(open) => { if (!open) onClose(); }}>
      {n && k && (
        <DialogContent
          data-achievement-notice
          ref={popupRef}
          initialFocus={popupRef}
          closeLabel={t("notice.close")}
          className="w-[min(440px,calc(100%-2rem))] overflow-hidden outline-none border-[#F7D774]/35 px-9 pt-9 pb-7 text-center shadow-[0_30px_90px_rgba(0,0,0,.6),0_0_80px_rgba(247,215,116,.14)]"
        >
          <div className="relative grid h-[170px] place-items-center">
            <div
              aria-hidden
              className="absolute top-1/2 left-1/2 -mt-[210px] -ml-[210px] size-[420px] rounded-full motion-safe:animate-[notice-spin_24s_linear_infinite]"
              style={{
                background: "repeating-conic-gradient(from 0deg, rgb(247 215 116 / .22) 0 6deg, transparent 6deg 18deg)",
                mask: "radial-gradient(circle, #000 20%, transparent 68%)",
              }}
            />
            <AchievementMedal
              icon={n.achievement.icon}
              medal={n.medal}
              size="xl"
              className="relative shadow-[0_0_50px_rgba(255,61,139,.45)] motion-safe:animate-[notice-pop_.6s_cubic-bezier(.2,.9,.3,1.2)_both]"
            />
            {CONFETTI}
          </div>
          <p className="mt-3.5 text-[11px] font-semibold tracking-[.16em] text-[#F7D774] uppercase">
            {"medal" in k ? t(`notice.kicker.${k.id}`, { medal: t(`medal.${k.medal}`) }) : t(`notice.kicker.${k.id}`)}
          </p>
          <DialogTitle className="mt-2 font-display text-3xl">{(en ? n.achievement.titleEn : n.achievement.title) ?? ""}</DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-normal text-muted-foreground">
            {en ? n.doneEn : n.done}
            {n.holders !== null && <>. {n.holders === 1 ? t("notice.holdersFirst") : t("notice.holders", { n: n.holders })}.</>}
          </DialogDescription>
          <div className="mt-4.5 inline-flex items-center gap-2 rounded-full bg-surface-2 px-4 py-2">
            <Coin />
            <span className="font-display text-xl font-bold text-live num">+{formatNumber(format, n.points)}</span>
            <span className="text-[13px] text-muted-foreground">{t("notice.toAccount")}</span>
          </div>
          <div className="mt-5.5 flex justify-center">
            <Link
              href={`/achievements#${n.key}`}
              onClick={onClose}
              className={cn("inline-flex h-10 items-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-foreground", FOCUS_RING)}
            >
              {t("notice.see")}
            </Link>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
};
