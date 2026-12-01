// parser/src/notion/client.ts
import { createNotionHttp } from "../newsroom/notion/http";
import { cardPropsPatch, P } from "../newsroom/card";
import { headingBlock, renderSection, SECTION_ORDER } from "../newsroom/body";
import { detectLang } from "../lib/lang";

export interface CreatePostParams {
  tgMessageId: string;
  tgChannelId: string;
  playerSlug?: string;
  mediaSourceSlug?: string;
  text: string;
  transcription?: string;
  mediaUrls: string[];
  date: Date;
}

const rt = (s: string) => ({ rich_text: s ? [{ type: "text", text: { content: s.slice(0, 2000) } }] : [] });

/** New TG message → desk card (Flow=tg, Status=draft) with the text under ## RU or ## EN. */
export async function createNotionPost(params: CreatePostParams): Promise<string> {
  const { tgMessageId, tgChannelId, playerSlug, mediaSourceSlug, text, transcription, mediaUrls, date } = params;
  const http = createNotionHttp({ token: process.env.NOTION_TOKEN! });
  const lang = detectLang(text || transcription || "");
  const body = [text, transcription ? `🎙 Транскрипция:\n${transcription}` : ""].filter(Boolean).join("\n\n");
  const sections = { ru: lang === "ru" ? body : null, en: lang === "en" ? body : null, sources: [], media: [], log: [`${new Date().toISOString()} · parser · draft · TG-канал ${tgChannelId}`] };

  const page = await http.request("POST", "/pages", {
    parent: { database_id: process.env.NOTION_DATABASE_ID! },
    properties: {
      ...cardPropsPatch({ title: (text || transcription || `Post ${tgMessageId}`).replace(/\s+/g, " ").slice(0, 80), flow: "tg", status: "draft", category: "LIFE", attempts: 0 }),
      [P.tgMessageId]: rt(tgMessageId),
      [P.tgChannelId]: rt(tgChannelId),
      [P.playerSlug]: rt(playerSlug ?? ""),
      [P.mediaSourceSlug]: rt(mediaSourceSlug ?? ""),
      [P.mediaUrls]: rt(JSON.stringify(mediaUrls)),
      [P.tgDate]: { date: { start: date.toISOString() } },
    },
    children: SECTION_ORDER.flatMap((k) => [headingBlock(k), ...renderSection(k, sections)]).slice(0, 100),
  });
  return page.id;
}
