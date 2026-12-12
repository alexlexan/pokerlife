// GET /api/link/x/callback?code&state — X sends the user back here; we trade the code for their access token
// and hand it to the API (POST /me/accounts/x), which reads the X account. Ends on <return>?linked=x or ?link_error=.
import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { ApiError, apiFetchWithError } from "@/lib/api";
import { auth } from "@/lib/auth";
import {
  X_CALLBACK_PATH,
  X_LINK_COOKIE,
  X_LINK_COOKIE_PATH,
  decodeLinkCookie,
  exchangeCode,
  fallbackReturn,
  linkErrorCode,
  publicOrigin,
  returnWith,
  xCredentials,
} from "@/lib/x-link";
import type { AccountsDto } from "@/types/api";

export const dynamic = "force-dynamic";

const sameState = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** The API's error code for the notice, or x_failed. */
async function linkOnApi(token: string, accessToken: string): Promise<string | null> {
  try {
    await apiFetchWithError<AccountsDto>("/me/accounts/x", token, {
      method: "POST",
      body: JSON.stringify({ accessToken }),
      cache: "no-store",
    });
    return null;
  } catch (e) {
    return e instanceof ApiError && e.code ? e.code : "x_failed";
  }
}

export async function GET(req: NextRequest) {
  const origin = publicOrigin(process.env, req.nextUrl.origin);
  const q = req.nextUrl.searchParams;
  const cookie = decodeLinkCookie(req.cookies.get(X_LINK_COOKIE)?.value);
  // the cookie's return path is re-checked on decode; without it, guess the locale
  const ret = cookie?.ret ?? fallbackReturn(req.headers.get("referer"), req.cookies.get("NEXT_LOCALE")?.value, origin);

  const finish = (key: "linked" | "link_error", value: string) => {
    const res = NextResponse.redirect(new URL(returnWith(ret, key, value), origin));
    res.cookies.set(X_LINK_COOKIE, "", { path: X_LINK_COOKIE_PATH, maxAge: 0 });
    return res;
  };

  const xError = q.get("error");
  if (xError) return finish("link_error", linkErrorCode(xError));
  const code = q.get("code");
  const state = q.get("state");
  if (!cookie || !code || !state || !sameState(state, cookie.state)) return finish("link_error", "expired");

  const creds = xCredentials(process.env);
  if (!creds) return finish("link_error", "x_off");
  const session = await auth();
  if (!session?.accessToken) return finish("link_error", "signed_out");

  const accessToken = await exchangeCode({
    code,
    verifier: cookie.verifier,
    redirectUri: `${origin}${X_CALLBACK_PATH}`,
    ...creds,
  });
  if (!accessToken) return finish("link_error", "x_failed");

  const error = await linkOnApi(session.accessToken, accessToken);
  return error ? finish("link_error", error) : finish("linked", "x");
}
