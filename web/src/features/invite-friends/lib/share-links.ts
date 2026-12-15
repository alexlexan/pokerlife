import { localePrefix } from "@/i18n/paths";

/** Without a locale the link is unprefixed and the middleware sends the friend to their own language. */
export const referralUrl = (code: string, site: string, locale?: string) => `${site}${locale ? localePrefix(locale) : ""}/r/${code}`;

export const shareLinks = (url: string, text: string) => {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return {
    telegram: `https://t.me/share/url?url=${u}&text=${t}`,
    x: `https://x.com/intent/post?text=${t}&url=${u}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
  };
};
