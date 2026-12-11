/**
 * Playing cards written with Telegram custom emoji.
 *
 * Players type hands with custom-emoji card packs: each card is its own picture ("K♥", "7♠"), but the
 * emoji's plain-text fallback is only the suit. Reading `msg.message` therefore turns "K♥ Q♥ 2♠" into
 * "♥️♥️♠️". Here we map the emoji document id back to the card and put the rank in front of the suit.
 *
 * Packs are mapped by hand once (download the set, look at the pictures, note the order). Both known packs hold
 * 13 cards per suit A K Q J 10 9 8 7 6 5 4 3 2, then 13 suitless cards (fallback ✖️ → "Ax"); only the suit order
 * differs. pcmcards also has arrows and series logos after the cards — not cards, not mapped.
 * An unknown pack shows up in the log as "[tg] unknown card emoji" — map it the same way.
 */

const RANKS = ["A", "K", "Q", "J", "10", "9", "8", "7", "6", "5", "4", "3", "2"];

type Pack = { name: string; suits: string[]; ids: string[] };

/** Each pack: documents in the set's order, 13 per suit A..2 in the order of `suits` ("x" = suitless, fallback ✖️). */
const PACKS: Pack[] = [
  {
    name: "pcmcards (@pokercm, set 1402831370794827789)",
    suits: ["♥️", "♠️", "♦️", "♣️", "x"],
    ids: [
    "5314658382508997931", "5314691393627634581", "5314450557631479831", "5314674299657796164", "5314627939780802947",
    "5314302510108786711", "5314699047259356032", "5314640193322499190", "5314767101016160940", "5314661758353291935",
    "5314457807536274429", "5314676464321313348", "5314496475126840055",
    "5314782227890977054", "5314777125469829785", "5314683877434865436", "5314262970639857430", "5314483727663906389",
    "5312255116378651779", "5314315609759038434", "5314653542080853788", "5314429379147741046", "5312066730523112417",
    "5314354981724241984", "5314275086742598822", "5314486334709054244",
    "5314312019166376321", "5314507285559522689", "5314249355593529353", "5314671095612192709", "5314612374819323737",
    "5314528949374566308", "5314689860324308472", "5314282465496415570", "5314753876811856172", "5314808461551221779",
    "5314405692403103986", "5314577061598215422", "5314489749208055178",
    "5314384685718060199", "5314499043517283280", "5314613332597030382", "5314640008638904825", "5314352074031381678",
    "5314541821391550977", "5312389059228744639", "5314283530648303566", "5314252379250506913", "5314387473151834164",
    "5314508505330236045", "5314698398719294487", "5314792295294319229",
    "5314335190514940837", "5314386854676543199", "5314500078604402161", "5314703999356648294", "5314653301562685881",
    "5314699987857193429", "5314572461688239746", "5314731109190221383", "5314439120133569775", "5314519942828146704",
    "5314698673597201503", "5314549152900725341", "5314257249743418944",
    ],
  },
  {
    name: "GTplus_cards (@GTplus, set 2016520830900502531)",
    suits: ["♦️", "♠️", "♥️", "♣️", "x"],
    ids: [
    "5449508711947087342", "5449392142239707157", "5449452503710083660", "5449650050730865558", "5449853189799067288",
    "5449786278503556655", "5451956040146922113", "5449846085923154978", "5451834892004403506", "5449543917794012242",
    "5449894357060597451", "5452133117353571277", "5449855891333490325",
    "5449493975914294455", "5449755745581055361", "5449829451514816422", "5449461643400488212", "5449900567583305483",
    "5449405692861525879", "5449913353700944618", "5449621927285011364", "5449407818870336583", "5449654650640835551",
    "5449534554765308155", "5449408746583274174", "5449710356366667519",
    "5451999363482037406", "5449565512889578277", "5449805829194690419", "5449501882949086191", "5449599838268205473",
    "5449879835776170287", "5449531080136765441", "5449381731238985123", "5449847022226035709", "5449849650746011631",
    "5449579304029564496", "5451966382428172097", "5449802504890004488",
    "5449657966355589455", "5449422340154766845", "5449504743397309303", "5449610734600238071", "5449660302817798542",
    "5449779956311698319", "5449885354809143130", "5449874892268810712", "5449836091534257730", "5449676198491763487",
    "5449806559339127594", "5452144623570957529", "5449744454112027571",
    "5449393430729893834", "5449874909448682577", "5449623241545003032", "5449701736367304990", "5449474051561011676",
    "5449707925415176690", "5449461596155848235", "5449840090148814490", "5449359642222183940", "5451850388246407793",
    "5449595925552998961", "5449455316913663713", "5449854757462126450",
    ],
  },
];

/** documentId → card text ("K♥️", "10♣️", "Ax") */
export const CARD_EMOJI: ReadonlyMap<string, string> = new Map(
  PACKS.flatMap((p) => p.ids.map((id, i): [string, string] => [id, RANKS[i % 13] + p.suits[Math.floor(i / 13)]])),
);

/** A fallback that looks like a card suit: such an emoji not in CARD_EMOJI is probably an unmapped card pack. */
const SUIT_FALLBACK = /^[♠♥♦♣✖]️?$/;

type EmojiEntity = {
  className?: string; offset: number; length: number; documentId?: { toString(): string } | string | bigint; url?: string;
};

/** One edit of the message text at a UTF-16 position: `del` code units removed there, `ins` put in their place. */
type Edit = { at: number; del: number; ins: string; rank: number };

/**
 * The message text with card custom emoji replaced by the card ("♥️" → "K♥️") and hidden links (text with a URL behind
 * it — the «СМОТРЕТЬ ВЫПУСК» buttons of posts) kept as markdown `[text](url)`, which the site renders; without it the
 * URL was lost. Entity offsets/lengths are UTF-16 code units — the same units as JS string indices.
 */
export function withCards(text: string, entities: readonly EmojiEntity[] | null | undefined, where = ""): string {
  if (!text || !entities?.length) return text;
  const edits: Edit[] = [];
  for (const e of entities) {
    if (e.className === "MessageEntityCustomEmoji" && e.documentId != null) {
      const id = String(e.documentId);
      const card = CARD_EMOJI.get(id);
      const alt = text.slice(e.offset, e.offset + e.length);
      if (card) edits.push({ at: e.offset, del: e.length, ins: card, rank: 0 });
      else if (SUIT_FALLBACK.test(alt)) console.warn(`[tg] unknown card emoji ${id} (${alt})${where ? ` in ${where}` : ""}`);
    } else if (e.className === "MessageEntityTextUrl" && e.url && text.slice(e.offset, e.offset + e.length).trim()) {
      edits.push({ at: e.offset, del: 0, ins: "[", rank: 1 });
      edits.push({ at: e.offset + e.length, del: 0, ins: `](${e.url})`, rank: 2 });
    }
  }
  // from the end, so earlier offsets stay valid; at one position: a replacement, then «[», then «](url)» — each one
  // lands in front of the previous, so the result reads «](a)[» + card
  edits.sort((a, b) => b.at - a.at || a.rank - b.rank);
  let out = text;
  for (const ed of edits) out = out.slice(0, ed.at) + ed.ins + out.slice(ed.at + ed.del);
  return out;
}

/** Card text for a rich-message TextCustomEmoji node, or its fallback. */
export function cardOrAlt(documentId: unknown, alt: string | undefined): string {
  return (documentId != null && CARD_EMOJI.get(String(documentId))) || alt || "";
}
