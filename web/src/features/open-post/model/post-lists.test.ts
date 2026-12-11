import { describe, expect, it, vi } from "vitest";
import { MAX_LISTS, PostLists } from "./post-lists";

const list = (...slugs: string[]) => slugs.map((slug) => ({ slug }));

describe("PostLists", () => {
  it("finds a post and its neighbours", () => {
    const s = new PostLists();
    s.open("feed", { posts: list("a", "b", "c") });
    expect(s.find("b")).toMatchObject({ post: { slug: "b" }, prev: { slug: "a" }, next: { slug: "c" } });
    expect(s.find("a")?.prev).toBeUndefined();
    expect(s.find("c")?.next).toBeUndefined();
  });

  it("has no neighbours for a post in no list (direct visit)", () => {
    const s = new PostLists();
    s.open("feed", { posts: list("a") });
    expect(s.find("zzz")).toBeNull();
  });

  it("prefers the most recently opened list", () => {
    const s = new PostLists();
    s.open("feed", { posts: list("a", "b", "c") });
    s.open("player:x", { posts: list("x", "b") });
    expect(s.find("b")?.next).toBeUndefined();
    expect(s.find("b")?.prev?.slug).toBe("x");
    // Back into the feed: reopening it makes it the most recent again.
    s.open("feed", { posts: list("a", "b", "c") });
    expect(s.find("b")?.next?.slug).toBe("c");
    // A slug only in an older list still resolves there.
    expect(s.find("x")?.next?.slug).toBe("b");
  });

  it("update keeps a list fresh without making it the most recent; ignores unknown keys", () => {
    const s = new PostLists();
    s.open("feed", { posts: list("a", "b") });
    s.open("other", { posts: list("b", "z") });
    s.update("feed", { posts: list("a", "b", "c") });
    s.update("never-opened", { posts: list("b", "q") });
    expect(s.find("b")?.next?.slug).toBe("z");
    expect(s.find("a")?.next?.slug).toBe("b");
    expect(s.find("q")).toBeNull();
  });

  it("reports nearEnd and passes onNearEnd through", () => {
    const s = new PostLists();
    const onNearEnd = vi.fn();
    s.open("feed", { posts: list(..."abcdefghij"), onNearEnd });
    expect(s.find("a")?.nearEnd).toBe(false);
    expect(s.find("f")?.nearEnd).toBe(true);
    s.find("f")?.onNearEnd?.();
    expect(onNearEnd).toHaveBeenCalledOnce();
  });

  it("drops the oldest lists beyond the limit and notifies subscribers", () => {
    const s = new PostLists();
    const listener = vi.fn();
    s.subscribe(listener);
    for (let i = 0; i <= MAX_LISTS; i++) s.open(`l${i}`, { posts: list(`p${i}`) });
    expect(s.find("p0")).toBeNull();
    expect(s.find(`p${MAX_LISTS}`)).not.toBeNull();
    expect(listener).toHaveBeenCalledTimes(MAX_LISTS + 1);
    expect(s.getVersion()).toBe(MAX_LISTS + 1);
  });
});
