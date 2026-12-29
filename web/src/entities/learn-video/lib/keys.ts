export const STEP_SEC = 10;
export const VOLUME_STEP = 0.1;

export type KeyAction = { type: "toggle" } | { type: "mute" } | { type: "fullscreen" } | { type: "seek"; by: number } | { type: "volume"; by: number };
type KeyInput = Pick<KeyboardEvent, "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

/** Holding the key down repeats these; the others act once per press. */
export const repeats = (a: KeyAction): boolean => a.type === "seek" || a.type === "volume";

/** Player shortcut for a key press. By key position (`code`), so M and F work in the Russian layout too.
 *  ↑/↓ scroll the page unless the player has focus. */
export const keyAction = (e: KeyInput, focused: boolean): KeyAction | null => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return null;
  switch (e.code) {
    case "ArrowLeft":
      return { type: "seek", by: -STEP_SEC };
    case "ArrowRight":
      return { type: "seek", by: STEP_SEC };
    case "ArrowUp":
      return focused ? { type: "volume", by: VOLUME_STEP } : null;
    case "ArrowDown":
      return focused ? { type: "volume", by: -VOLUME_STEP } : null;
    case "Space":
      return { type: "toggle" };
    case "KeyM":
      return { type: "mute" };
    case "KeyF":
      return { type: "fullscreen" };
    default:
      return null;
  }
};
