import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { permanentPath } from "@/lib/unprefixed";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

export default function middleware(request: NextRequest) {
  const path = permanentPath(request.nextUrl.pathname);
  if (!path) return intl(request);
  const url = request.nextUrl.clone();
  url.pathname = path;
  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
