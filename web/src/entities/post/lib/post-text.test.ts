import { describe, it, expect } from "vitest";
import {
  postTitleAndExcerpt, postCardText, postHeadline, postSeoTitle, postText, postSourceName, postSourceAvatar, parseCredit, SITE_AVATAR,
} from "./post-text";

describe("postTitleAndExcerpt", () => {
  it("uses the first line as title and strips markdown", () => {
    expect(postTitleAndExcerpt("## **Как я сыграл AK**\n\nЧетыре стола до [денег](https://x.y).\nСтек 18 бб")).toEqual({
      title: "Как я сыграл AK",
      excerpt: "Четыре стола до денег. Стек 18 бб",
    });
  });
  it("handles empty text", () => {
    expect(postTitleAndExcerpt(null)).toEqual({ title: "", excerpt: "" });
  });
  it("a single paragraph has no headline, even with an early sentence break", () => {
    const text = "Третье место на Red Dragon! Спасибо Макао, вернусь за реваншем в следующем году, а пока отдыхаю и разбираю раздачи.";
    expect(postTitleAndExcerpt(text)).toEqual({ title: "", excerpt: text });
    const zlotnikov = "И еще важная инфа я подписал стак по доте 2 и мои пацаны будут рады вашей поддержке, турнир уже завтра";
    expect(postTitleAndExcerpt(zlotnikov)).toEqual({ title: "", excerpt: zlotnikov });
  });
  it("a short single line is a caption, not a headline", () => {
    expect(postTitleAndExcerpt("Мощный заряд от Бориса вчера получил ⚡️")).toEqual({ title: "", excerpt: "Мощный заряд от Бориса вчера получил ⚡️" });
  });
  it("a long first line followed by more text is not a headline either", () => {
    const first = "PLO-заметка почему двойномастные руки с рундаунами играют лучше чем кажется на первый взгляд в шестимаксе";
    expect(postTitleAndExcerpt(`${first}\nВторая строка`)).toEqual({ title: "", excerpt: `${first} Вторая строка` });
  });
});

describe("postText", () => {
  it("uses the English translation on en", () => {
    expect(postText({ text: "Привет", textEn: "Hello" }, "en")).toBe("Hello");
  });
  it("falls back to the original without a translation", () => {
    expect(postText({ text: "Привет", textEn: null }, "en")).toBe("Привет");
    expect(postText({ text: "Привет", textEn: "" }, "en")).toBe("Привет");
    expect(postText({ text: "Привет" }, "en")).toBe("Привет");
  });
  it("keeps the original on ru", () => {
    expect(postText({ text: "Привет", textEn: "Hello" }, "ru")).toBe("Привет");
  });
  it("reads the excerpts of a feed summary (no full text)", () => {
    expect(postText({ excerpt: "Привет…", excerptEn: "Hello…" }, "en")).toBe("Hello…");
    expect(postText({ excerpt: "Привет…", excerptEn: "Hello…" }, "ru")).toBe("Привет…");
    // ?lang=en: the API already put the English excerpt (or the original) into `excerpt`
    expect(postText({ excerpt: "Hello…" }, "en")).toBe("Hello…");
    expect(postText({ excerpt: null }, "ru")).toBeNull();
  });
  it("prefers the full text when both are there", () => {
    expect(postText({ text: "Полный текст", excerpt: "Полный…" }, "ru")).toBe("Полный текст");
  });
});

describe("postSourceName", () => {
  const player = { id: "p", slug: "p", nameEn: "Sergey", nameRu: "Сергей", photoUrl: null };
  const mediaSource = { id: "m", slug: "m", name: "PokerNews", avatarUrl: null };
  it("prefers the player, Russian name on ru", () => {
    expect(postSourceName({ origin: "TG", player, mediaSource }, "ru")).toBe("Сергей");
    expect(postSourceName({ origin: "TG", player, mediaSource }, "en")).toBe("Sergey");
    expect(postSourceName({ origin: "TG", player: { ...player, nameRu: null }, mediaSource: null }, "ru")).toBe("Sergey");
  });
  it("falls back to the media source, then the site", () => {
    expect(postSourceName({ origin: "TG", player: null, mediaSource }, "ru")).toBe("PokerNews");
    expect(postSourceName({ origin: "TG", player: null, mediaSource: null }, "ru")).toBe("PokerLife");
  });
  it("our articles are PokerLife's even when they name a player", () => {
    expect(postSourceName({ origin: "WEB", player, mediaSource: null }, "ru")).toBe("PokerLife");
    expect(postSourceName({ origin: "DATA", player, mediaSource: null }, "ru")).toBe("PokerLife");
  });
});

describe("postHeadline", () => {
  it("uses the explicit title and keeps the whole text as body", () => {
    expect(postHeadline({ title: "Кленин берёт титул", titleEn: "Klenin wins", text: "Первый абзац.\nВторой.", textEn: "First.\nSecond." }, "ru")).toEqual({
      title: "Кленин берёт титул", excerpt: "Первый абзац. Второй.", body: "Первый абзац.\nВторой.",
    });
    expect(postHeadline({ title: "Кленин", titleEn: "Klenin wins", text: "Текст", textEn: "Text" }, "en").title).toBe("Klenin wins");
  });
  it("falls back to the Russian title on /en when there is no English one", () => {
    expect(postHeadline({ title: "Кленин", titleEn: null, text: "Текст", textEn: null }, "en").title).toBe("Кленин");
  });
  it("gives a summary the same headline and excerpt as the full post", () => {
    const text = "**Заголовок** поста\n\nТело [поста](https://x.y) и ещё текст";
    const full = postHeadline({ text }, "ru");
    const summary = postHeadline({ excerpt: "Заголовок поста\nТело поста и ещё текст" }, "ru");
    expect(summary.title).toBe(full.title);
    expect(summary.excerpt).toBe(full.excerpt);
  });
  it("derives title from the first line for TG posts", () => {
    expect(postHeadline({ text: "Заголовок\nТело поста" }, "ru")).toEqual({ title: "Заголовок", excerpt: "Тело поста", body: "Тело поста" });
  });
  it("TG post with a chosen headline: the headline plus the FULL verbatim text (first line kept)", () => {
    const text = "И еще важная инфа\nя подписал стак по доте 2";
    expect(postHeadline({ title: "Злотников подписал команду по Dota 2", titleEn: "Zlotnikov signs a Dota 2 team", untitled: false, text, textEn: "One more thing\nI signed a Dota 2 team" }, "ru"))
      .toEqual({ title: "Злотников подписал команду по Dota 2", excerpt: "И еще важная инфа я подписал стак по доте 2", body: text });
    expect(postHeadline({ title: "Злотников подписал команду по Dota 2", titleEn: "Zlotnikov signs a Dota 2 team", text, textEn: "x" }, "en").title).toBe("Zlotnikov signs a Dota 2 team");
  });
  it("TG post the moderator left untitled: no headline even with a short first line, the whole text is the body", () => {
    const text = "Мощный заряд от Бориса\nвчера получил ⚡️";
    expect(postHeadline({ title: null, untitled: true, text }, "ru")).toEqual({ title: "", excerpt: "Мощный заряд от Бориса вчера получил ⚡️", body: text });
    expect(postHeadline({ title: null, untitled: true, excerpt: "Мощный заряд от Бориса\nвчера получил ⚡️" }, "ru").title).toBe("");
  });
  it("legacy one-paragraph TG post: no headline, the paragraph is the body", () => {
    const text = "И еще важная инфа я подписал стак по доте 2 и мои пацаны будут рады вашей поддержке";
    expect(postHeadline({ title: null, untitled: false, text }, "ru")).toEqual({ title: "", excerpt: text, body: text });
  });
});

describe("postCardText", () => {
  it("TG post: no headline on the card, the whole text (first line included) is the excerpt", () => {
    const text = "Хеннигес против Рубиральты\nКвалификант за $11 на **EPT Prague**";
    expect(postCardText({ origin: "TG", title: "Хеннигес против Рубиральты: квалификант", text }, "ru"))
      .toEqual({ title: "", excerpt: "Хеннигес против Рубиральты Квалификант за $11 на EPT Prague" });
    expect(postCardText({ origin: "TG", title: null, untitled: false, text: "Заголовок\nТело" }, "ru")).toEqual({ title: "", excerpt: "Заголовок Тело" });
  });
  it("TG post on /en: the English text", () => {
    expect(postCardText({ origin: "TG", title: "Т", titleEn: "T", text: "Текст", textEn: "Text" }, "en")).toEqual({ title: "", excerpt: "Text" });
  });
  it("WEB/DATA post keeps its headline", () => {
    expect(postCardText({ origin: "WEB", title: "Заголовок", text: "Текст поста" }, "ru")).toEqual({ title: "Заголовок", excerpt: "Текст поста" });
  });
});

describe("postSeoTitle", () => {
  it("uses the headline when there is one", () => {
    expect(postSeoTitle({ title: "Кленин берёт титул", text: "x" }, "Иван", "ru")).toBe("Кленин берёт титул");
  });
  it("untitled: author + the first ~60 chars of the text, cut on a word", () => {
    const text = "И еще важная инфа я подписал стак по доте 2 и мои пацаны будут рады вашей поддержке";
    const t = postSeoTitle({ untitled: true, text }, "Анатолий Злотников", "ru");
    expect(t).toBe("Анатолий Злотников: И еще важная инфа я подписал стак по доте 2 и мои пацаны…");
    expect(postSeoTitle({ untitled: true, text: "Мощный заряд ⚡️" }, "Борис", "ru")).toBe("Борис: Мощный заряд ⚡️");
    expect(postSeoTitle({ untitled: true, text: "" }, "Борис", "ru")).toBe("Борис");
  });
});

describe("parseCredit", () => {
  it("a bare source (how credits are stored now) is a photo credit", () =>
    expect(parseCredit("Triton Poker")).toEqual({ kind: "photo", source: "Triton Poker" }));
  it("strips a stored «Фото:» / «Photo:» label so the page language picks its own", () => {
    expect(parseCredit("Фото: Triton Poker")).toEqual({ kind: "photo", source: "Triton Poker" });
    expect(parseCredit("photo:pokernews.com")).toEqual({ kind: "photo", source: "pokernews.com" });
    expect(parseCredit("  Фото —  WSOP ")).toEqual({ kind: "photo", source: "WSOP" });
  });
  it("generated images keep the illustration label", () => {
    expect(parseCredit("Иллюстрация: PokerLife")).toEqual({ kind: "illustration", source: "PokerLife" });
    expect(parseCredit("Illustration: PokerLife")).toEqual({ kind: "illustration", source: "PokerLife" });
  });
  it("nothing to show", () => {
    expect(parseCredit(null)).toBeNull();
    expect(parseCredit("Фото:  ")).toBeNull();
  });
});

describe("postSourceAvatar", () => {
  it("player photo, else media avatar, else our logo", async () => {
    expect(postSourceAvatar({ origin: "TG", player: { photoUrl: "p.jpg" }, mediaSource: null } as never)).toBe("p.jpg");
    expect(postSourceAvatar({ origin: "TG", player: null, mediaSource: { avatarUrl: "m.jpg" } } as never)).toBe("m.jpg");
    expect(postSourceAvatar({ origin: "TG", player: null, mediaSource: null } as never)).toBe(SITE_AVATAR);
    expect(postSourceAvatar({ origin: "WEB", player: { photoUrl: "p.jpg" }, mediaSource: null } as never)).toBe(SITE_AVATAR);
  });
});
