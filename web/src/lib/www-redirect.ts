/**
 * The www host answers with a permanent redirect to the canonical one (next.config `redirects`, which run before the
 * middleware): served as a copy, it got its own URLs into Google's index.
 */
export function wwwRedirects(site: string) {
  const { origin, hostname } = new URL(site);
  if (hostname === "localhost" || hostname.startsWith("www.")) return [];
  return [
    {
      source: "/:path*",
      has: [{ type: "host" as const, value: `www.${hostname}`.replaceAll(".", "\\.") }],
      destination: `${origin}/:path*`,
      permanent: true,
    },
  ];
}
