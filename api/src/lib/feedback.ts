// api/src/lib/feedback.ts — validation, rate limit and image sniffing for POST /feedback (routes/feedback.ts).
import { mediaUrlError } from "./mediaHosts";

export const FEEDBACK_KINDS = ["BUG", "DATA", "IDEA", "PARTNER"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
/** Partner form chips (/partners «Что интересно»). */
export const PARTNER_INTERESTS = ["series", "special", "streams", "channel", "other"] as const;

/** Max lengths (characters, after trimming). */
export const FEEDBACK_LIMITS = {
  text: 4000,
  contact: 200,
  name: 100,
  company: 150,
  pageUrl: 1000,
  userAgent: 500,
  viewport: 20,
} as const;

/** Screenshot: PNG / JPEG / WebP up to 5 MB. */
export const SCREENSHOT_MAX_BYTES = 5 * 1024 * 1024;

export interface FeedbackInput {
  kind: FeedbackKind;
  text: string;
  contact: string | null;
  name: string | null;
  company: string | null;
  interest: string[];
  pageUrl: string | null;
  userAgent: string | null;
  viewport: string | null;
  screenshotUrl: string | null;
}

export type FeedbackCheck = { ok: true; data: FeedbackInput } | { ok: false; error: string; message: string };

const fail = (error: string, message: string): FeedbackCheck => ({ ok: false, error, message });

/** Optional string field: absent / null / blank → null; not a string or too long → an error message. */
function optional(body: Record<string, unknown>, key: keyof typeof FEEDBACK_LIMITS): string | null | { error: string } {
  const v = body[key];
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") return { error: `${key} must be a string` };
  const s = v.trim();
  if (s.length > FEEDBACK_LIMITS[key]) return { error: `${key} is longer than ${FEEDBACK_LIMITS[key]} characters` };
  return s || null;
}

/** A screenshot URL must be one we uploaded: our CDN, under assets/feedback/. */
export function screenshotUrlError(url: string): string | null {
  const err = mediaUrlError("screenshotUrl", url);
  if (err) return err;
  return new URL(url).pathname.includes("/assets/feedback/") ? null : "screenshotUrl must come from POST /feedback/screenshot";
}

/** True when the request is a bot filling the hidden `website` field: answer as if it went through, save nothing. */
export function isHoneypot(body: Record<string, unknown>): boolean {
  const v = body.website;
  return v !== undefined && v !== null && v !== "";
}

export function validateFeedback(raw: unknown): FeedbackCheck {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("invalid_body", "JSON object expected");
  const body = raw as Record<string, unknown>;
  const kind = body.kind;
  if (typeof kind !== "string" || !(FEEDBACK_KINDS as readonly string[]).includes(kind)) {
    return fail("invalid_body", `kind must be one of ${FEEDBACK_KINDS.join(", ")}`);
  }
  if (typeof body.text !== "string" || !body.text.trim()) return fail("empty", "text is required");
  const text = body.text.trim();
  if (text.length > FEEDBACK_LIMITS.text) return fail("too_long", `text is longer than ${FEEDBACK_LIMITS.text} characters`);

  const fields: Record<string, string | null> = {};
  for (const key of ["contact", "name", "company", "pageUrl", "userAgent", "viewport"] as const) {
    const v = optional(body, key);
    if (v !== null && typeof v === "object") return fail("invalid_body", v.error);
    fields[key] = v;
  }
  if (kind === "PARTNER" && !fields.contact) return fail("contact_required", "contact (email or Telegram) is required");
  if (fields.pageUrl && !/^https?:\/\//i.test(fields.pageUrl)) return fail("invalid_body", "pageUrl must be an http(s) URL");
  if (fields.viewport && !/^\d{1,5}[x×]\d{1,5}$/.test(fields.viewport)) return fail("invalid_body", "viewport must look like 1440x900");

  let interest: string[] = [];
  if (body.interest !== undefined && body.interest !== null) {
    if (!Array.isArray(body.interest) || body.interest.some((v) => !(PARTNER_INTERESTS as readonly string[]).includes(v as string))) {
      return fail("invalid_body", `interest must be an array of ${PARTNER_INTERESTS.join(", ")}`);
    }
    interest = [...new Set(body.interest as string[])];
  }

  let screenshotUrl: string | null = null;
  if (body.screenshotUrl !== undefined && body.screenshotUrl !== null && body.screenshotUrl !== "") {
    if (typeof body.screenshotUrl !== "string") return fail("invalid_body", "screenshotUrl must be a string");
    const err = screenshotUrlError(body.screenshotUrl);
    if (err) return fail("invalid_body", err);
    screenshotUrl = body.screenshotUrl;
  }

  return {
    ok: true,
    data: {
      kind: kind as FeedbackKind,
      text,
      contact: fields.contact,
      name: kind === "PARTNER" ? fields.name : null,
      company: kind === "PARTNER" ? fields.company : null,
      interest: kind === "PARTNER" ? interest : [],
      pageUrl: fields.pageUrl,
      userAgent: fields.userAgent,
      viewport: fields.viewport?.replace("×", "x") ?? null,
      screenshotUrl,
    },
  };
}

/** The image type by its first bytes (never trust the Content-Type header). */
export function sniffImage(buf: Buffer): { ext: "png" | "jpg" | "webp"; contentType: string } | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: "png", contentType: "image/png" };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", contentType: "image/jpeg" };
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    return { ext: "webp", contentType: "image/webp" };
  }
  return null;
}

/**
 * In-memory sliding-window limit per key (client IP). One API process serves the site, so a process-local map is
 * enough; a restart forgets the counts, which is fine for an anti-spam limit.
 */
export function createRateLimiter(opts: { limit: number; windowMs: number; now?: () => number }) {
  const hits = new Map<string, number[]>();
  const now = opts.now ?? Date.now;
  const recent = (key: string) => {
    const cut = now() - opts.windowMs;
    const list = (hits.get(key) ?? []).filter((t) => t > cut);
    if (list.length) hits.set(key, list);
    else hits.delete(key);
    return list;
  };
  return {
    /** True when `key` has used up its limit in the window. */
    blocked: (key: string) => recent(key).length >= opts.limit,
    hit: (key: string) => {
      hits.set(key, [...recent(key), now()]);
      // keep the map bounded: drop the oldest keys if a flood of distinct IPs comes in
      if (hits.size > 10_000) for (const k of [...hits.keys()].slice(0, 1000)) hits.delete(k);
    },
    reset: () => hits.clear(),
  };
}

/** A private, loopback, link-local or CGNAT address (an internal hop, never a visitor). Strips a port / [v6] brackets. */
export function isPrivateAddress(raw: string | undefined): boolean {
  if (!raw) return false;
  let ip = raw.trim();
  const bracket = /^\[([^\]]+)\](?::\d+)?$/.exec(ip);
  if (bracket) ip = bracket[1];
  else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) ip = ip.slice(0, ip.lastIndexOf(":"));
  const v4 = ip.toLowerCase().startsWith("::ffff:") ? ip.slice(7) : ip;
  if (/^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(v4)) return true;
  return /^(::1|0:0:0:0:0:0:0:1)$/.test(ip) || /^f[cd][0-9a-f]{2}:/i.test(ip) || /^fe[89ab][0-9a-f]:/i.test(ip);
}

/**
 * The client's IP for the per-IP limits. In prod there is no nginx of ours: the platform's ingress appends the
 * visitor's address to X-Forwarded-For, so the trusted entry is the rightmost public one (internal load-balancer
 * hops after it are private addresses and skipped) — anything left of it the client wrote itself (a random
 * X-Real-IP / X-Forwarded-For per request used to dodge every limit). X-Real-IP is believed only from the internal network without X-Forwarded-For: the web server
 * relaying its visitor's IP (web/src/lib/telegram-auth.ts, via API_INTERNAL_URL).
 */
export function clientIp(
  headers: Record<string, string | string[] | undefined>,
  socketIp: string | undefined,
): string {
  const fwd = headers["x-forwarded-for"];
  const fwdList = (Array.isArray(fwd) ? fwd.join(",") : fwd ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (fwdList.length === 0) {
    const real = headers["x-real-ip"];
    if (isPrivateAddress(socketIp) && typeof real === "string" && real.trim()) return real.trim();
    return socketIp ?? "unknown";
  }
  for (let i = fwdList.length - 1; i >= 0; i--) if (!isPrivateAddress(fwdList[i])) return fwdList[i];
  return fwdList[0];
}
