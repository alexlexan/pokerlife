// api/src/lib/notify/push.ts — browser push (Web Push + VAPID via the web-push package); the web's service worker
// (web/public/sw.js) shows {title, body, url}. A device answering 404/410 has unsubscribed: the caller deletes it.
import webpush from "web-push";
import type { Vapid } from "./config";
import type { Message } from "./telegram";

/** The part of web-push used here (tests inject a fake). */
export interface PushSender {
  sendNotification(
    sub: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    options: { vapidDetails: Vapid; TTL: number },
  ): Promise<unknown>;
}

const real: PushSender = { sendNotification: (sub, payload, options) => webpush.sendNotification(sub, payload, options) };
let sender: PushSender = real;
/** For tests: null restores web-push. */
export function setPushSender(s: PushSender | null) {
  sender = s ?? real;
}

export type PushDevice = { id: string; endpoint: string; p256dh: string; auth: string };
/** gone = ids of devices that unsubscribed (404/410). */
export type PushResult = { sent: number; gone: string[]; failed: number };

/** How long a push service keeps an undelivered message (the device is offline). */
const TTL_SEC = 6 * 3600;

export async function sendPush(devices: PushDevice[], m: Message, vapid: Vapid): Promise<PushResult> {
  const out: PushResult = { sent: 0, gone: [], failed: 0 };
  const payload = JSON.stringify({ title: m.title, body: m.body, url: m.url });
  for (const d of devices) {
    try {
      await sender.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, { vapidDetails: vapid, TTL: TTL_SEC });
      out.sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) out.gone.push(d.id);
      else {
        out.failed++;
        console.warn(`[notify] push → ${status ?? "error"}: ${e instanceof Error ? e.message : e}`);
      }
    }
  }
  return out;
}
