// GET /api/link/x/start?return=/me — begins linking X (OAuth 2.0 + PKCE) from the «Аккаунты» card.
import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import {
  X_CALLBACK_PATH,
  X_LINK_COOKIE,
  X_LINK_COOKIE_PATH,
  X_LINK_COOKIE_TTL,
  authorizeUrl,
  challengeFor,
  encodeLinkCookie,
  newLinkSecrets,
  publicOrigin,
  returnWith,
  safeReturn,
  signInPath,
  xCredentials,
} from "@/lib/x-link";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = publicOrigin(process.env, req.nextUrl.origin);
  const ret = safeReturn(req.nextUrl.searchParams.get("return"));
  const go = (path: string) => NextResponse.redirect(new URL(path, origin));

  const session = await auth();
  if (!session?.accessToken) return go(signInPath(ret));
  const creds = xCredentials(process.env);
  if (!creds) return go(returnWith(ret, "link_error", "x_off"));

  const { state, verifier } = newLinkSecrets();
  const res = NextResponse.redirect(
    authorizeUrl({ clientId: creds.clientId, redirectUri: `${origin}${X_CALLBACK_PATH}`, state, challenge: challengeFor(verifier) }),
  );
  res.cookies.set(X_LINK_COOKIE, encodeLinkCookie({ state, verifier, ret }), {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https:"),
    path: X_LINK_COOKIE_PATH,
    maxAge: X_LINK_COOKIE_TTL,
  });
  return res;
}
