// What the «В браузере» tile does on mount with this browser's existing push subscription.

/**
 * off — no subscription here; wait — no session yet; foreign — another user turned push on in this browser (or it
 * predates the owner marker): show off, touch nothing (their logout releases it); repost — mine, re-send it;
 * resubscribe — mine but made with an old VAPID key, permission still granted; drop — old key, no permission: unsubscribe.
 */
export type MountAction = "off" | "wait" | "foreign" | "repost" | "resubscribe" | "drop";

type MountInput = {
  hasSub: boolean;
  /** localStorage pl-push-owner. */
  owner: string | null;
  /** session.user.id; null while the session loads. */
  userId: string | null;
  keyMatches: boolean;
  permission: NotificationPermission;
};

export const mountAction = ({ hasSub, owner, userId, keyMatches, permission }: MountInput): MountAction => {
  if (!hasSub) return "off";
  if (!userId) return "wait";
  if (owner !== userId) return "foreign";
  if (keyMatches) return "repost";
  return permission === "granted" ? "resubscribe" : "drop";
};

/** Rejects with Error("timeout") when `p` takes longer than `ms`. */
export const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
