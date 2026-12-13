// web/src/features/take-quest/lib/refocus.ts — keyboard focus across «Взять» ⇄ «Отказаться» (pure): the pressed control
// unmounts when the card flips, so it leaves a note and the control that mounts for the same quest takes the focus.
// The note expires: a late flip (an error, then a refetch minutes later) never steals the focus.
export const REFOCUS_TTL_MS = 10_000;

export type Refocus = { key: string; at: number } | null;

/** Whether the control just mounted for `key` should take the focus left by `note`. */
export const shouldRefocus = (note: Refocus, key: string, now: number): boolean =>
  !!note && note.key === key && now - note.at < REFOCUS_TTL_MS;
