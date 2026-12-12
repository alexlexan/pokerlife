import { describe, expect, it } from "vitest";
import { localeOnly, syncBody } from "./locale-sync";

const saved = { timezone: "Europe/Moscow", locale: "ru" as const };

describe("syncBody", () => {
  it("is null when nothing differs", () => {
    expect(syncBody(saved, "Europe/Moscow", "ru")).toBeNull();
  });

  it("sends only what differs", () => {
    expect(syncBody(saved, "Europe/Berlin", "ru")).toEqual({ timezone: "Europe/Berlin" });
    expect(syncBody(saved, "Europe/Moscow", "en")).toEqual({ locale: "en" });
    expect(syncBody(saved, "Asia/Tbilisi", "en")).toEqual({ timezone: "Asia/Tbilisi", locale: "en" });
  });

  it("skips an unknown browser zone", () => {
    expect(syncBody(saved, null, "ru")).toBeNull();
  });
});

describe("localeOnly", () => {
  it("drops the zone the API rejected, keeps the locale", () => {
    expect(localeOnly({ timezone: "Bad/Zone", locale: "en" })).toEqual({ locale: "en" });
  });

  it("is null when only the zone was sent", () => {
    expect(localeOnly({ timezone: "Bad/Zone" })).toBeNull();
  });
});
