"use client";
// GA4 events: import { track } from "@/shared/lib/analytics". Page views are GA's own (layout's <GoogleAnalytics>).
import { sendGAEvent } from "@next/third-parties/google";
import { makeTrack } from "./events";

export type { AnalyticsEvents, EventName } from "./events";

/**
 * gtag's init script may run after an early event (e.g. login on the first render): create the queue it adopts
 * (`window.dataLayer = window.dataLayer || []`), so the event waits there instead of being dropped.
 */
const send = (...args: Parameters<typeof sendGAEvent>) => {
  const w = window as unknown as { dataLayer?: unknown[] };
  w.dataLayer ??= [];
  sendGAEvent(...args);
};

export const track = makeTrack(process.env.NEXT_PUBLIC_GA_ID, send);
