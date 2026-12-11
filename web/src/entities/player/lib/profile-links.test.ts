import { describe, expect, it } from "vitest";
import { profileLinks } from "./profile-links";

const none = { tgChannel: null, twitchChannel: null, youtubeChannel: null, hendonmobId: null, streams: [] };

describe("profileLinks", () => {
  it("nothing linked → no links", () => expect(profileLinks(none)).toEqual([]));
  it("Telegram and Hendon Mob by handle / id, in a fixed order", () => {
    expect(profileLinks({ ...none, hendonmobId: "123", tgChannel: "pokerist" })).toEqual([
      { label: "Telegram", href: "https://t.me/pokerist" },
      { label: "HendonMob", href: "https://pokerdb.thehendonmob.com/player.php?a=p&n=123" },
    ]);
  });
});
