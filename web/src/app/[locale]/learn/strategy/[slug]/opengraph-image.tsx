// OG card of a strategy article: dark ground, eyebrow, title, PokerLoop. Static per slug × locale.
// Font: Onest Bold — the wght=700 static instance (fontTools varLib.instancer) of Onest[wght].ttf from
// github.com/google/fonts/tree/main/ofl/onest; satori can't read variable fonts. SIL Open Font License 1.1,
// no reserved font name: src/assets/fonts/Onest-OFL.txt.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { notFound } from "next/navigation";
import { ImageResponse } from "next/og";
import { STRATEGY_SLUGS, loadStrategy } from "@/content/learn/strategy/registry";
import { routing } from "@/i18n/routing";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamicParams = false;
// Both params: a metadata route doesn't inherit the layout's locale params, and with only `slug` Next 16
// prerenders no paths at all (every image 404s with dynamicParams = false).
export const generateStaticParams = () =>
  routing.locales.flatMap((locale) => STRATEGY_SLUGS.map((slug) => ({ locale, slug })));

export default async function Image({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const page = await loadStrategy(locale, slug);
  if (!page) notFound();
  const font = await readFile(path.join(process.cwd(), "src/assets/fonts/Onest-Bold.ttf"));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "#0A0910",
          color: "#F4F1FA",
          fontFamily: "Onest",
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 4, color: "#FF3D8B", textTransform: "uppercase" }}>
          {locale === "ru" ? "Стратегия покера" : "Poker strategy"}
        </div>
        <div style={{ fontSize: 72, lineHeight: 1.05 }}>{page.h1 ?? page.title}</div>
        <div style={{ fontSize: 30, color: "#8F89A3" }}>PokerLoop</div>
      </div>
    ),
    { ...size, fonts: [{ name: "Onest", data: font, weight: 700 }] },
  );
}
