import { describe, it, expect } from "vitest";
import { createFormatter, createTranslator } from "next-intl";
import { TIME_ZONE } from "@/i18n/routing";
import ru from "../../../../messages/ru.json";
import en from "../../../../messages/en.json";
import { monthTileLabels } from "./month-player";

const setup = (locale: "ru" | "en", messages: typeof ru) => ({
  t: createTranslator({ locale, messages, namespace: "home.monthTile" }),
  f: createFormatter({ locale, timeZone: TIME_ZONE }),
});

describe("monthTileLabels", () => {
  const r = setup("ru", ru);
  const e = setup("en", en);
  it("current month: «Игрок месяца · декабрь»", () => {
    expect(monthTileLabels({ period: "current", month: "2026-12" }, r.t, r.f)).toEqual({ pill: "Игрок месяца · декабрь", month: "декабрь" });
    expect(monthTileLabels({ period: "current", month: "2026-12" }, e.t, e.f)).toEqual({ pill: "Player of the month · December", month: "December" });
  });
  it("previous month: the genitive «Игрок ноября» / «Player of November»", () => {
    expect(monthTileLabels({ period: "previous", month: "2026-11" }, r.t, r.f)).toEqual({ pill: "Игрок ноября", month: "ноябрь" });
    expect(monthTileLabels({ period: "previous", month: "2026-11" }, e.t, e.f)).toEqual({ pill: "Player of November", month: "November" });
    expect(monthTileLabels({ period: "previous", month: "2026-05" }, r.t, r.f).pill).toBe("Игрок мая");
  });
  it("all-time leader: no month", () => {
    expect(monthTileLabels({ period: "allTime", month: null }, r.t, r.f)).toEqual({ pill: "Лидер рейтинга", month: null });
    expect(monthTileLabels({ period: "allTime", month: null }, e.t, e.f)).toEqual({ pill: "Rating leader", month: null });
  });
});
