// One check for every return / callbackUrl we accept (sign-in page, X linking): never an open redirect.

const BASE = "http://x";
/** Control characters and backslashes: browsers strip or reinterpret them (`/\t/evil.com` → `//evil.com`). */
const UNSAFE = /[\u0000-\u001F\u007F\\]/;

/** A same-site path (`pathname + search + hash`), else `fallback`. */
export const safePath = (raw: string | string[] | null | undefined, fallback: string): string => {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || !v.startsWith("/") || UNSAFE.test(v)) return fallback;
  try {
    const u = new URL(v, BASE);
    return u.origin === BASE ? u.pathname + u.search + u.hash : fallback;
  } catch {
    return fallback;
  }
};
