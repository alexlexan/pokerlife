import { useEffect, useEffectEvent, type RefObject } from "react";
import { keyAction, repeats } from "../lib/keys";
import type { Player } from "./use-player";

const OWN_KEYS = "input, textarea, select, [contenteditable], [role=menu], [role=dialog]";

/** Keyboard control of a started video while it is on screen, wherever the focus is — except in fields, menus and dialogs. */
export const useShortcuts = (p: Player, stageRef: RefObject<HTMLDivElement | null>) => {
  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    const [stage, target] = [stageRef.current, e.target];
    if (!stage || !p.started || p.failed || e.defaultPrevented || !(target instanceof Element) || target.closest(OWN_KEYS)) return;
    if (e.code === "Space" && target.closest("button, a, summary")) return; // presses that button
    const box = stage.getBoundingClientRect();
    if (box.bottom <= 0 || box.top >= window.innerHeight) return;
    const action = keyAction(e, p.fullscreen || stage.contains(target));
    if (!action) return;
    e.preventDefault();
    if (e.repeat && !repeats(action)) return;
    if (action.type === "toggle") p.toggle();
    if (action.type === "seek") p.step(action.by);
    if (action.type === "volume") p.changeVolume((p.muted ? 0 : p.volume) + action.by);
    if (action.type === "mute") p.toggleMute();
    if (action.type === "fullscreen") void p.toggleFullscreen();
  });
  useEffect(() => {
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
};
