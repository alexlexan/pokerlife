import { useEffect, useRef } from "react";
import { STEP_SEC } from "../lib/keys";
import { DOUBLE_TAP_MS, isDoubleTap, tapSide, type Tap } from "../lib/timeline";
import type { Player } from "../model/use-player";

type PlayerSurfaceProps = { player: Player };

/** The picture itself. Mouse: click pauses, double click opens full screen. Touch: a tap shows or hides the buttons,
 *  a double tap on a side seeks 10 seconds. Keyboard users have the buttons and shortcuts. */
export const PlayerSurface = ({ player: p }: PlayerSurfaceProps) => {
  const touch = useRef(false);
  const prev = useRef<Tap | null>(null);
  const single = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(single.current), []);

  const onTap = (x: number, width: number, at: number) => {
    const tap = { at, side: tapSide(x, width) };
    clearTimeout(single.current);
    if (isDoubleTap(prev.current, tap)) p.step(tap.side * STEP_SEC);
    else single.current = setTimeout(p.visible ? p.sleep : p.wake, DOUBLE_TAP_MS); // wait: it may become a double tap
    prev.current = tap;
  };

  return (
    <div
      aria-hidden
      className="absolute inset-0 touch-manipulation select-none"
      onPointerDown={(e) => {
        touch.current = e.pointerType !== "mouse";
      }}
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        if (touch.current) onTap(e.clientX - box.left, box.width, e.timeStamp);
        else p.toggle();
      }}
      onDoubleClick={() => !touch.current && void p.toggleFullscreen()}
    />
  );
};
