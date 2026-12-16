import { ApiError, apiFetchWithError } from "@/lib/api";
import { apiBase } from "@/lib/api-url";
import type { FeedbackCreated, FeedbackScreenshot } from "@/types/api";

/** «Сообщить о проблеме» types (the partner form sends PARTNER). */
export const PROBLEM_KINDS = ["BUG", "DATA", "IDEA"] as const;
export type ProblemKind = (typeof PROBLEM_KINDS)[number];
export type FeedbackKind = ProblemKind | "PARTNER";

/** Partner form chips, in the design's order. */
export const PARTNER_INTERESTS = ["series", "special", "streams", "channel", "other"] as const;
export type PartnerInterest = (typeof PARTNER_INTERESTS)[number];

/** Same limits as the API (api/src/lib/feedback.ts). */
export const TEXT_MAX = 4000;
export const CONTACT_MAX = 200;
export const SCREENSHOT_MAX_BYTES = 5 * 1024 * 1024;
export const SCREENSHOT_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export interface FeedbackBody {
  kind: FeedbackKind;
  text: string;
  contact?: string;
  name?: string;
  company?: string;
  interest?: PartnerInterest[];
  pageUrl?: string;
  userAgent?: string;
  viewport?: string;
  screenshotUrl?: string;
  /** Honeypot: a hidden field people never fill. */
  website?: string;
}

/**
 * Site numbers for the /partners tiles: exact below 100 ("55"), then rounded down with a plus —
 * to tens below 1000 ("120+"), to hundreds above ("1 200+" / "1,200+").
 */
export function formatStat(n: number, locale: string): string {
  if (!Number.isFinite(n) || n < 0) return "0";
  if (n < 100) return String(Math.floor(n));
  const step = n < 1000 ? 10 : 100;
  const rounded = Math.floor(n / step) * step;
  return `${new Intl.NumberFormat(locale === "ru" ? "ru-RU" : "en-US").format(rounded).replace(/ | /g, " ")}+`;
}

/** "Chrome 142 · macOS" from a user agent (best effort; the raw string goes along too). */
export function describeBrowser(ua: string): string {
  const browser =
    match(ua, /Edg(?:e|A|iOS)?\/(\d+)/, "Edge") ??
    match(ua, /OPR\/(\d+)/, "Opera") ??
    match(ua, /YaBrowser\/(\d+)/, "Yandex") ??
    match(ua, /SamsungBrowser\/(\d+)/, "Samsung Internet") ??
    match(ua, /Firefox\/(\d+)/, "Firefox") ??
    match(ua, /FxiOS\/(\d+)/, "Firefox") ??
    match(ua, /CriOS\/(\d+)/, "Chrome") ??
    match(ua, /Chrome\/(\d+)/, "Chrome") ??
    (/Safari\//.test(ua) ? match(ua, /Version\/(\d+)/, "Safari") ?? "Safari" : null);
  const os = /iPhone|iPad|iPod/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS X|Macintosh/.test(ua)
        ? "macOS"
        : /Windows/.test(ua)
          ? "Windows"
          : /CrOS/.test(ua)
            ? "ChromeOS"
            : /Linux/.test(ua)
              ? "Linux"
              : null;
  return [browser, os].filter(Boolean).join(" · ") || "Unknown browser";
}

function match(ua: string, re: RegExp, name: string): string | null {
  const m = ua.match(re);
  return m ? `${name} ${m[1]}` : null;
}

/** What the dialog attaches by itself: page, browser (readable + raw, ≤ 500 chars), viewport "1440x900". */
export function clientContext(): { pageUrl: string; userAgent: string; viewport: string; browser: string } {
  const ua = navigator.userAgent;
  const browser = describeBrowser(ua);
  return {
    pageUrl: window.location.href.slice(0, 1000),
    userAgent: `${browser} — ${ua}`.slice(0, 500),
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    browser,
  };
}

/** "poker-loop.com/ru/players/x" — the page shown in the dialog (no scheme, no query). */
export function shortPageUrl(href: string): string {
  try {
    const u = new URL(href);
    return `${u.host}${u.pathname === "/" ? "" : u.pathname}`;
  } catch {
    return href;
  }
}

export type ScreenshotProblem = "type" | "size";

/** Client-side check before upload (the API checks the bytes again). */
export function screenshotProblem(file: { type: string; size: number }): ScreenshotProblem | null {
  if (!(SCREENSHOT_TYPES as readonly string[]).includes(file.type)) return "type";
  if (file.size > SCREENSHOT_MAX_BYTES) return "size";
  return null;
}

/** "@name", "name" or a t.me link → { label: "@name", href: "https://t.me/name" }; anything else → null. */
export function telegramContact(value: string | undefined): { label: string; href: string } | null {
  const v = value?.trim();
  if (!v) return null;
  const m = v.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{3,})\/?$/) ?? v.match(/^@?([A-Za-z0-9_]{3,})$/);
  return m ? { label: `@${m[1]}`, href: `https://t.me/${m[1]}` } : null;
}

/** POST /feedback; a signed-in visitor's token attaches the account. */
export function sendFeedback(body: FeedbackBody, token?: string): Promise<FeedbackCreated> {
  return apiFetchWithError<FeedbackCreated>("/feedback", token, { method: "POST", body: JSON.stringify(body) });
}

/** POST /feedback/screenshot with the file as the raw body → its URL on our CDN. */
export async function uploadScreenshot(file: File): Promise<string> {
  const res = await fetch(`${apiBase()}/feedback/screenshot`, {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  const body = (await res.json().catch(() => null)) as (FeedbackScreenshot & { error?: string; message?: string }) | null;
  if (!res.ok || !body?.url) throw new ApiError(res.status, body?.error ?? null, body?.message ?? null);
  return body.url;
}

/** The message key (namespace "feedback.errors") for a failed send. */
export function errorKey(
  e: unknown,
): "rateLimited" | "screenshotType" | "screenshotSize" | "screenshotUnavailable" | "contactRequired" | "tooLong" | "generic" {
  if (e instanceof ApiError) {
    if (e.code === "uploads_disabled") return "screenshotUnavailable";
    if (e.status === 429) return "rateLimited";
    if (e.status === 415) return "screenshotType";
    if (e.status === 413) return "screenshotSize";
    if (e.code === "contact_required") return "contactRequired";
    if (e.code === "too_long") return "tooLong";
  }
  return "generic";
}
