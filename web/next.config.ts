import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { IMAGE_HOSTS } from "./src/lib/image-hosts";
import { wwwRedirects } from "./src/lib/www-redirect";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const isDev = process.env.NODE_ENV !== "production";
const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").origin;

/**
 * Content-Security-Policy: a second line of defence if user text ever reaches the page as HTML.
 * Scripts from our origin plus telegram-widget.js (telegram.org) for Telegram.Login.auth — never its embedded
 * button, whose data-onauth needs eval; the login popup's result may be fetched from oauth.telegram.org (connect-src).
 * Inline scripts stay allowed because Next.js, next-themes and the JSON-LD blocks are inline (a nonce would
 * force every page dynamic). Embeds: YouTube and Twitch players (oauth.telegram.org frames kept for Telegram).
 * Images/video: any https (post media, avatars, thumbnails). Workers: only our /sw.js (browser push); its push
 * subscription goes to the API (connect-src), the push service itself is reached by the browser, not by the page.
 * Google Analytics 4: gtag.js from googletagmanager.com, hits to *.google-analytics.com (regional hosts included).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://telegram.org https://www.googletagmanager.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  "worker-src 'self'",
  `connect-src 'self' ${apiOrigin} https://oauth.telegram.org https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com${isDev ? " ws: http://localhost:*" : ""}`,
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://player.twitch.tv https://clips.twitch.tv https://oauth.telegram.org",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
  "frame-ancestors 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-XSS-Protection", value: "0" }, // legacy auditor off (modern recommendation)
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  output: "standalone",
  // The strategy OG card reads its font from src/assets at render time; standalone output only copies traced files.
  // Keys are picomatch globs over the route path («*» matches the [locale]/[slug] segments; the metadata route may
  // carry a trailing id segment).
  outputFileTracingIncludes: {
    "/*/learn/strategy/*/opengraph-image{,/**}": ["./src/assets/fonts/**"],
  },
  async redirects() {
    return wwwRedirects(process.env.NEXT_PUBLIC_SITE_URL ?? "https://poker-loop.com");
  },
  async headers() {
    // The site runs behind the granite.so edge (TLS only, no nginx), so every security header comes from here.
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  images: {
    // WebP only: AVIF encodes ~5× slower. On granite (2 vCPU) a page's ~20 uncached images took 11 s as AVIF
    // vs 2 s as WebP (measured 2026-12-03); the optimizer cache lives in the container and is empty after a deploy.
    formats: ["image/webp"],
    minimumCacheTTL: 86400,
    // One list for next.config and the Avatar's unoptimized fallback (src/lib/image-hosts.ts).
    remotePatterns: IMAGE_HOSTS.map((hostname) => ({ protocol: "https" as const, hostname })),
  },
};

export default withNextIntl(nextConfig);
