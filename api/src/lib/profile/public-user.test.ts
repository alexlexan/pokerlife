// api/src/lib/profile/public-user.test.ts
import { describe, it, expect } from "vitest";
import { publicUser, USER_FACE } from "./public-user";

describe("publicUser", () => {
  it("prefers the nickname and the uploaded avatar", () => {
    expect(publicUser({ nickname: "pokerfox", name: "Иван Петров", avatarUrl: "https://cdn/a.webp", image: "https://g/p.jpg" }))
      .toEqual({ name: "pokerfox", image: "https://cdn/a.webp" });
  });
  it("falls back to the moderated Google name and picture", () => {
    expect(publicUser({ nickname: null, name: "Иван Петров", avatarUrl: null, image: "https://g/p.jpg" }))
      .toEqual({ name: "Иван Петров", image: "https://g/p.jpg" });
  });
  it("hides an advertising Google name", () => {
    expect(publicUser({ nickname: null, name: "Промокод t.me/bonus", avatarUrl: null, image: null }).name).toBeNull();
  });
  it("selects exactly the four columns it reads", () => {
    expect(USER_FACE).toEqual({ nickname: true, name: true, avatarUrl: true, image: true });
  });
});
