import type { MetadataRoute } from "next";

const GROUND = "#0A0910";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "PokerLoop",
    short_name: "PokerLoop",
    description: "Poker news, players, tournaments and streams — in English and Russian",
    lang: "en",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: GROUND,
    theme_color: GROUND,
    categories: ["news", "sports", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
