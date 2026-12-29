import { describe, expect, it } from "vitest";
import { STRATEGY_SLUGS } from "@/content/learn/strategy/list";
import { learnNav } from "./learn-nav";

const keys = (hasVideos: boolean) => learnNav(hasVideos).map((i) => i.key);
const strategy = STRATEGY_SLUGS.length ? ["learnStrategy"] : [];

describe("learnNav", () => {
  it("«Стратегия» only once there is an article (the hub 404s before)", () => expect(keys(false)).toEqual(["learnBasics", ...strategy, "learnTools"]));
  it("«Видео» only when the language has a video", () => expect(keys(true)).toEqual(["learnBasics", ...strategy, "learnVideos", "learnTools"]));
});
