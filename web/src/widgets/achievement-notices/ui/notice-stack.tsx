"use client";
// web/src/widgets/achievement-notices/ui/notice-stack.tsx — the toast queue (design Tg51hCVTgE block 3): the front toast,
// up to two peeking under it, and «+ ещё N · всего +X» when more came at once. Desktop: bottom-right, clear of the
// header and the chip; phones: a banner under the header (the tab bar and the thumb are at the bottom).
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/format";
import { NoticeToast } from "./notice-toast";
import { noticeId, type Notice } from "../lib/notice";

export type NoticeStackProps = {
  toasts: Notice[];
  folded: { count: number; points: number };
  paused: boolean;
  onDone: () => void;
  /** «+ ещё N» was followed: the whole stack goes */
  onClear: () => void;
};

export const NoticeStack = ({ toasts, folded, paused, onDone, onClear }: NoticeStackProps) => {
  const t = useTranslations("achievements.notice");
  const format = useFormatter();
  const [front, ...behind] = toasts;
  const more = behind.length + folded.count;
  const total = toasts.reduce((s, n) => s + n.points, 0) + folded.points;
  return (
    <section
      aria-label={t("region")}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top)+3.5rem+0.5rem)] z-[55] [--notice-from:-12px] md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:w-[400px] md:[--notice-from:12px]"
    >
      {front && (
        <div className="pointer-events-auto relative">
          {/* the next ones peek from under the front toast */}
          {behind.slice(0, 2).reverse().map((n, i, arr) => (
            <div
              key={noticeId(n)}
              aria-hidden
              className="absolute inset-x-0 -bottom-2 h-full rounded-2xl border border-ink/12 bg-surface-2"
              style={{ transform: `translateY(${(arr.length - i) * 6}px) scale(${1 - (arr.length - i) * 0.02})`, opacity: 1 - (arr.length - i) * 0.25 }}
            />
          ))}
          <NoticeToast key={noticeId(front)} notice={front} paused={paused} onDone={onDone} />
          {more > 0 && (
            <div className="mt-3 flex justify-end">
              <Link href="/achievements" onClick={onClear} className="text-xs font-semibold text-brand">
                {t("more", { n: more, points: formatNumber(format, total) })}
              </Link>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
