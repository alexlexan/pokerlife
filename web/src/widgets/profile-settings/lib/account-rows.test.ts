import { describe, expect, it } from "vitest";
import { accountRows, linkNotice, mePath, withoutLinkParams } from "./account-rows";

const none = { google: null, telegram: null, x: null };

describe("accountRows", () => {
  it("Google user, nothing else linked, both providers configured", () => {
    expect(accountRows({ ...none, google: { email: "a@b.c" } }, { telegramBotId: "bot", xEnabled: true })).toEqual([
      { kind: "google", linked: true, handle: "a@b.c" },
      { kind: "telegram", linked: false, handle: null },
      { kind: "x", linked: false, handle: null },
    ]);
  });

  it("linked handles: @username, else the Telegram name", () => {
    const rows = accountRows(
      { google: { email: null }, telegram: { username: null, name: "Ann Lee" }, x: { username: "annx" } },
      { telegramBotId: "bot", xEnabled: true },
    );
    expect(rows.map((r) => r.handle)).toEqual([null, "Ann Lee", "@annx"]);
    expect(accountRows({ ...none, telegram: { username: "ann", name: "Ann" } }, { telegramBotId: "b", xEnabled: false })[0])
      .toEqual({ kind: "telegram", linked: true, handle: "@ann" });
  });

  it("Telegram-only user: no Google row (Google can't be added here)", () => {
    const rows = accountRows({ ...none, telegram: { username: "ann", name: "Ann" } }, { telegramBotId: "bot", xEnabled: true });
    expect(rows.map((r) => r.kind)).toEqual(["telegram", "x"]);
  });

  it("unconfigured providers hide their unlinked rows; linked ones stay so they can be unlinked", () => {
    expect(accountRows({ ...none, google: { email: "a@b.c" } }, { telegramBotId: null, xEnabled: false }).map((r) => r.kind)).toEqual(["google"]);
    const linked = { google: { email: "a@b.c" }, telegram: { username: "t", name: null }, x: { username: "x" } };
    expect(accountRows(linked, { telegramBotId: null, xEnabled: false }).map((r) => r.kind)).toEqual(["google", "telegram", "x"]);
  });
});

describe("linkNotice", () => {
  it("?linked=x → success; ?link_error=… → the X error; nothing → null", () => {
    expect(linkNotice(new URLSearchParams("linked=x"))).toEqual({ tone: "ok", key: "linked.x" });
    expect(linkNotice(new URLSearchParams("link_error=account_taken"))).toEqual({ tone: "error", key: "errors.takenX" });
    expect(linkNotice(new URLSearchParams("link_error=cancelled"))).toEqual({ tone: "error", key: "errors.cancelled" });
    expect(linkNotice(new URLSearchParams("link_error=boom"))).toEqual({ tone: "error", key: "errors.generic" });
    expect(linkNotice(new URLSearchParams("linked=other"))).toBeNull();
    expect(linkNotice(new URLSearchParams(""))).toBeNull();
  });
});

describe("withoutLinkParams", () => {
  it("drops linked / link_error, keeps the rest; null when there was nothing to drop", () => {
    expect(withoutLinkParams("/en/me", "?linked=x&tab=1")).toBe("/en/me?tab=1");
    expect(withoutLinkParams("/me", "?link_error=x_failed")).toBe("/me");
    expect(withoutLinkParams("/me", "?tab=1")).toBeNull();
  });
});

describe("mePath", () => {
  it("Russian at the root, other locales prefixed", () => {
    expect(mePath("ru")).toBe("/me");
    expect(mePath("en")).toBe("/en/me");
  });
});
