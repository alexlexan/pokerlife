// api/src/lib/notify/push.ts — browser push (Web Push + VAPID via the web-push package); the web's service worker
// (web/public/sw.js) shows {title, body, url}. Only a device answering 404/410 (unsubscribed) is gone: the caller
// deletes it. Other answers (401/403 = our VAPID setup, 400/413 = a bad request) keep the device and are logged.
import webpush from "web-push";
import type { Vapid } from "./config";
import type { Message } from "./telegram";

/** The part of web-push used here (tests inject a fake). */
export interface PushSender {
  sendNotification(
    sub: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    options: { vapidDetails: Vapid; TTL: number; timeout: number },
  ): Promise<unknown>;
}

const real: PushSender = { sendNotification: (sub, payload, options) => webpush.sendNotification(sub, payload, options) };
let sender: PushSender = real;
/** For tests: null restores web-push. */
export function setPushSender(s: PushSender | null) {
  sender = s ?? real;
}

/**
 * Push services of the browsers (Chrome/Edge/Opera/Brave → FCM, Firefox → Mozilla autopush, Edge legacy → WNS,
 * Safari → Apple web push). web-push POSTs to the endpoint from the server, so only these exact hosts are accepted —
 * not every *.googleapis.com (no requests to arbitrary Google/AWS-hosted URLs). WNS hosts are per region: a suffix.
 * Checked when a device is saved (routes/me-notifications.ts) and again before each send (older rows).
 */
const PUSH_HOSTS = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"]);
const PUSH_HOST_SUFFIXES = [".notify.windows.com"];
export function pushEndpointAllowed(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    const host = u.hostname.toLowerCase();
    return u.protocol === "https:" && !u.username && !u.password && !u.port &&
      (PUSH_HOSTS.has(host) || PUSH_HOST_SUFFIXES.some((h) => host.endsWith(h)));
  } catch {
    return false;
  }
}

export type PushDevice = { id: string; endpoint: string; p256dh: string; auth: string };
/** gone = ids of devices to delete (see GONE); error = the first failure as «<status>: <push service's answer>». */
export type PushResult = { sent: number; gone: string[]; failed: number; error?: string };

/** How long a push service keeps an undelivered message (the device is offline). */
const TTL_SEC = 6 * 3600;
const TIMEOUT_MS = 10_000;
/** Only these mean the subscription itself is dead. 401/403 are our VAPID setup (wrong key pair, bad subject), 400/413
 * a bad request: the device is fine, so it stays and the answer is reported (the test send shows it). */
const GONE = new Set([404, 410]);

/** «403: <body>» — the push service's own text (web-push puts it in `body`), else the error message. */
const failure = (e: unknown): string => {
  const err = e as { statusCode?: number; body?: unknown; message?: string };
  const text = typeof err.body === "string" && err.body.trim() ? err.body : (err.message ?? String(e));
  return `${err.statusCode ?? "error"}: ${text.replace(/\s+/g, " ").trim().slice(0, 200)}`;
};

export async function sendPush(devices: PushDevice[], m: Message, vapid: Vapid): Promise<PushResult> {
  const out: PushResult = { sent: 0, gone: [], failed: 0 };
  const payload = JSON.stringify({ title: m.title, body: m.body, url: m.url });
  for (const d of devices) {
    if (!pushEndpointAllowed(d.endpoint)) {
      out.gone.push(d.id); // saved before the allowlist was narrowed: never POSTed to, the caller deletes it
      continue;
    }
    try {
      await sender.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, { vapidDetails: vapid, TTL: TTL_SEC, timeout: TIMEOUT_MS });
      out.sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status !== undefined && GONE.has(status)) out.gone.push(d.id);
      else {
        out.failed++;
        const why = failure(e);
        out.error ??= why;
        console.warn(`[notify] push → ${why}`);
      }
    }
  }
  return out;
}
