// The /r/<code> cookie (set by app/[locale]/r/[code]/route.ts).
export const REF_COOKIE = "pl_ref";
export const REF_COOKIE_DAYS = 30;

/** Lower-cased code or null when it can't be one (shape of api/src/lib/referral/code.ts; the API checks it again). */
export const refCode = (raw: string): string | null => {
  const v = raw.trim().toLowerCase();
  return /^[a-z0-9]{8}$/.test(v) ? v : null;
};

export const readRefCookie = (cookie: string): string | null => {
  const hit = cookie.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${REF_COOKIE}=`));
  if (!hit) return null;
  try {
    return refCode(decodeURIComponent(hit.slice(REF_COOKIE.length + 1)));
  } catch {
    return null;
  }
};
