import { chunkIndex, sitemapIds, sitemapIndexXml, sitemapUrl } from "@/lib/sitemap";

// The sitemap index over app/sitemap.ts's chunks (Next does not generate one for generateSitemaps).
export const revalidate = 3600;

export async function GET() {
  const chunks = await chunkIndex();
  const xml = sitemapIndexXml(
    sitemapIds(chunks).map((id) => {
      const k = id.startsWith("posts-") ? Number(id.slice("posts-".length)) : -1;
      return { url: sitemapUrl(id), lastModified: chunks?.[k]?.lastModified };
    }),
  );
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
