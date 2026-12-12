// Referral link: remember who invited, then show the predictions.
import { NextResponse, type NextRequest } from "next/server";
import { REF_COOKIE, REF_COOKIE_DAYS, refCode } from "@/features/claim-referral";

type Ctx = { params: Promise<{ locale: string; code: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const { locale, code } = await params;
  const target = new URL(locale === "en" ? "/en/predictions" : "/predictions", req.url);
  const res = NextResponse.redirect(target);
  const ref = refCode(code);
  // the first link a visitor opened wins
  if (ref && !req.cookies.get(REF_COOKIE)) {
    res.cookies.set(REF_COOKIE, ref, { maxAge: REF_COOKIE_DAYS * 86_400, path: "/", sameSite: "lax" });
  }
  return res;
}
