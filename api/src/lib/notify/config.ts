// api/src/lib/notify/config.ts — which delivery channels the server can use (env). A missing env = that channel is off.
import { telegramBotToken } from "../telegram/verify";

export type Vapid = { publicKey: string; privateKey: string; subject: string };

/** VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT (all three), or null: browser push is off. */
export function vapidConfig(): Vapid | null {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim();
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

export const telegramConfigured = (): boolean => telegramBotToken() !== null;
export const pushConfigured = (): boolean => vapidConfig() !== null;
/** At least one channel: otherwise detectors only mark rows as seen and nothing is queued. */
export const notifyConfigured = (): boolean => telegramConfigured() || pushConfigured();
