// api/src/lib/profile/public-user.test.ts
import { describe, it, expect } from "vitest";
import { publicUser, USER_FACE } from "./public-user";

const NO_LOOK = { frame: null, nick: null, badge: null };
const BARE = { frameId: null, nickStyleId: null, badgeId: null };

describe("publicUser", () => {
  it("prefers the nickname and the uploaded avatar", () => {
    expect(publicUser({ nickname: "pokerfox", name: "Иван Петров", avatarUrl: "https://cdn/a.webp", image: "https://g/p.jpg", ...BARE }))
      .toEqual({ name: "pokerfox", image: "https://cdn/a.webp", look: NO_LOOK });
  });
  it("falls back to the moderated Google name and picture", () => {
    expect(publicUser({ nickname: null, name: "Иван Петров", avatarUrl: null, image: "https://g/p.jpg", ...BARE }))
      .toEqual({ name: "Иван Петров", image: "https://g/p.jpg", look: NO_LOOK });
  });
  it("hides an advertising Google name", () => {
    expect(publicUser({ nickname: null, name: "Промокод t.me/bonus", avatarUrl: null, image: null, ...BARE }).name).toBeNull();
  });
  it("adds the equipped look, dropping ids that are not catalog items of that slot", () => {
    const u = { nickname: "pokerfox", name: null, avatarUrl: null, image: null, frameId: "frame-neon", nickStyleId: "nick-gold", badgeId: "ocean-crab" };
    expect(publicUser(u)).toEqual({ name: "pokerfox", image: null, look: { frame: "frame-neon", nick: "nick-gold", badge: "ocean-crab" } });
    expect(publicUser({ ...u, frameId: "nick-gold", nickStyleId: "gone-item", badgeId: null }).look).toEqual(NO_LOOK);
  });
  it("selects exactly the columns it reads", () => {
    expect(USER_FACE).toEqual({ nickname: true, name: true, avatarUrl: true, image: true, frameId: true, nickStyleId: true, badgeId: true });
  });
});
