import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
    remotePatterns: [
      // Media library / post media / player photos / festival covers (S3 behind the novps CDN).
      { protocol: "https", hostname: "life-ynoig.cdn.europe.novps.app" },
      // Direct S3 public URLs (stories uploads, legacy media).
      { protocol: "https", hostname: "nl.s3.novps.app" },
      { protocol: "https", hostname: "s3.novps.io" },
      // Legacy HendonMob player photos.
      { protocol: "https", hostname: "pokerdb.thehendonmob.com" },
      // Google account avatars (auth button).
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};

export default withNextIntl(nextConfig);
