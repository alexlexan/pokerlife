"use client";
// web/src/widgets/achievement-notices/ui/achievement-notices.tsx — announces reached achievement tiers (design
// Tg51hCVTgE): polls GET /me/achievements/unseen, sends moments to the full-screen window and the rest to the toast
// stack, marks what it shows as seen (POST /me/achievements/seen) and refreshes the points. Nothing new while held
// (use-hold.ts). Mounted once in the layout; renders nothing for a guest.
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useMarkSeen, useUnseenAchievements } from "@/entities/achievement";
import { MY_POINTS_HISTORY_KEY, MY_POINTS_KEY } from "@/entities/points";
import { useAccessToken } from "@/shared/api";
import { noticeId, split, type Notice } from "../lib/notice";
import { useHold } from "../model/use-hold";
import { NoticeMoment } from "./notice-moment";
import { NoticeStack } from "./notice-stack";

const NO_FOLD = { count: 0, points: 0 };

/** Guests get nothing: no hold polling, no empty live region. */
export const AchievementNotices = () => (useAccessToken() ? <Notices /> : null);

const Notices = () => {
  const { data } = useUnseenAchievements();
  const { mutate: markSeen } = useMarkSeen();
  const qc = useQueryClient();
  const hold = useHold();
  const shown = useRef(new Set<string>());
  const [toasts, setToasts] = useState<Notice[]>([]);
  const [folded, setFolded] = useState(NO_FOLD);
  const [moments, setMoments] = useState<Notice[]>([]);

  useEffect(() => {
    if (!data || hold) return;
    const fresh = data.items.filter((n) => !shown.current.has(noticeId(n)));
    if (!fresh.length) return;
    for (const n of fresh) shown.current.add(noticeId(n));
    const s = split(fresh, toasts.length);
    if (s.moments.length) setMoments((m) => [...m, ...s.moments]);
    if (s.toasts.length) setToasts((q) => [...q, ...s.toasts]);
    if (s.folded.count) setFolded((f) => ({ count: f.count + s.folded.count, points: f.points + s.folded.points }));
    markSeen(fresh.map((n) => ({ key: n.key, tier: n.tier })));
    // points from a tier reached by a job (a settled market) aren't in the chip yet
    void qc.invalidateQueries({ queryKey: MY_POINTS_KEY });
    void qc.invalidateQueries({ queryKey: MY_POINTS_HISTORY_KEY });
  }, [data, hold, toasts.length, markSeen, qc]);

  const nextToast = () => {
    setToasts((q) => q.slice(1));
    // the last toast is gone: «+ ещё N» goes with it
    if (toasts.length <= 1) setFolded(NO_FOLD);
  };

  return (
    <>
      <NoticeStack
        toasts={toasts}
        folded={folded}
        paused={hold || moments.length > 0}
        onDone={nextToast}
        onClear={() => {
          setToasts([]);
          setFolded(NO_FOLD);
        }}
      />
      <NoticeMoment notice={moments[0]} onClose={() => setMoments((m) => m.slice(1))} />
    </>
  );
};
