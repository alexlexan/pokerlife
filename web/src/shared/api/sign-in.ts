/** A same-site path (one leading `/`, no `//` or `/\`), else `/`: never an open redirect after sign-in. */
export const safeCallbackUrl = (raw: string | string[] | undefined | null): string => {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return "/";
  return v;
};

const SIGN_IN = /^(\/en)?\/sign-in\/?$/;

/**
 * The sign-in page (app/[locale]/sign-in) in the locale of `pathname` (Russian has no prefix, English is /en),
 * coming back to the current page. On the sign-in page itself it keeps that page's callbackUrl.
 */
export const signInHref = (pathname: string, search: string): string => {
  const prefix = pathname === "/en" || pathname.startsWith("/en/") ? "/en" : "";
  const back = SIGN_IN.test(pathname)
    ? safeCallbackUrl(new URLSearchParams(search).get("callbackUrl"))
    : `${pathname}${search}`;
  return `${prefix}/sign-in?callbackUrl=${encodeURIComponent(back)}`;
};

/** Sends a guest to the sign-in page (Google or Telegram), back to this page afterwards. */
export const goToSignIn = () => {
  window.location.assign(signInHref(window.location.pathname, window.location.search));
};
