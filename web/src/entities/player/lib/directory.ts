import type { Player } from "@/types/api";
import { localName } from "@/lib/derive";

export type DirectoryGroup = { letter: string; players: { slug: string; name: string }[] };

/** Every player by the first letter of the name in this language, A–Z; names that start with no letter go last under «#». */
export const playerDirectory = (players: Pick<Player, "slug" | "nameEn" | "nameRu">[], locale: string): DirectoryGroup[] => {
  const { compare } = new Intl.Collator(locale);
  const groups = new Map<string, DirectoryGroup["players"]>();
  for (const p of players) {
    const name = localName(p, locale).trim();
    // NFD drops the accent: Ö is filed under O
    const first = name.normalize("NFD").charAt(0).toLocaleUpperCase(locale);
    const letter = /\p{L}/u.test(first) ? first : "#";
    groups.set(letter, [...(groups.get(letter) ?? []), { slug: p.slug, name }]);
  }
  return [...groups]
    .map(([letter, list]) => ({ letter, players: list.sort((a, b) => compare(a.name, b.name)) }))
    .sort((a, b) => Number(a.letter === "#") - Number(b.letter === "#") || compare(a.letter, b.letter));
};
