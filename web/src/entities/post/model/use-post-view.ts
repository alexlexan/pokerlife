"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { AnyPost } from "@/types/api";
import { formatRelative } from "@/lib/format";
import { useNow } from "@/shared/lib";
import { postCardText, postHeadline, postSeoTitle, postSourceAvatar, postSourceName, postText } from "../lib/post-text";
import { postMedia } from "../lib/post-media";

export type PostView = {
  sourceName: string;
  sourceAvatar: string | null;
  text: string | null;
  /** "" = no headline (a TG post whose text is a caption): render the text in body type, never as a heading. */
  title: string;
  excerpt: string;
  body: string;
  /** The card in a feed/strip: a TG post has no headline there (`postCardText`); "" = none. */
  cardTitle: string;
  cardExcerpt: string;
  /** Document title text: the headline, or «<author>: <start of the text>» for a post without one. */
  seoTitle: string;
  /** The post's media in the page language (on /en without the images with Russian text — `postMedia`). */
  media: string[];
  /** First media URL, null for a text-only post. */
  preview: string | null;
  /** Category label in the page language. */
  category: string;
  /** «5 мин назад»; "" until hydrated (no SSR/client mismatch). */
  time: string;
};

/** What a post shows, in the page language: its source, texts, category and age. */
export const usePostView = (post: AnyPost): PostView => {
  const t = useTranslations("feed");
  const locale = useLocale();
  const format = useFormatter();
  const now = useNow();

  const sourceName = postSourceName(post, locale);
  const { title, excerpt, body } = postHeadline(post, locale);
  const card = postCardText(post, locale);
  const media = postMedia(post, locale);

  return {
    sourceName,
    sourceAvatar: postSourceAvatar(post),
    text: postText(post, locale),
    title,
    excerpt,
    body,
    cardTitle: card.title,
    cardExcerpt: card.excerpt,
    seoTitle: postSeoTitle(post, sourceName, locale),
    media,
    preview: media[0] ?? null,
    category: t(`categories.${post.category}`),
    time: now === null ? "" : formatRelative(format, post.createdAt, now, t("justNow")),
  };
};
