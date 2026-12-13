// api/src/routes/achievements.test.ts — GET /achievements: the public catalog.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

import achievementsRouter from "./achievements";
import { achievementsSchema } from "../contracts/achievements";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use("/achievements", achievementsRouter);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("GET /achievements", () => {
  it("lists 27, counts 26 («Микс-игрок» soon) with a hidden secret; no GOAT", async () => {
    const res = await fetch(base + "/achievements");
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
    const body = achievementsSchema.parse(await res.json());
    expect(body.total).toBe(26);
    expect(body.items).toHaveLength(27);
    expect(body.totalPoints).toBe(4340);
    expect(body.sections).toEqual(["PREDICTIONS", "REGULARITY", "LEARNING", "COMMUNITY", "SITE", "SPECIAL"]);
    expect(body.items.find((i) => i.key === "reader")).toMatchObject({ quest: true, soon: false, section: "SITE", dailyCap: 30 });
    expect(body.items.find((i) => i.key === "mix-player")).toMatchObject({ quest: false, soon: true, dailyCap: null });
    expect(body.items.find((i) => i.key === "bullseye")).toMatchObject({ quest: false, soon: false, dailyCap: null });
    const secret = body.items.find((i) => i.key === "run-good")!;
    expect(secret).toMatchObject({ secret: true, title: null, titleEn: null, description: null, descriptionEn: null, icon: "four-leaf-clover" });
    expect(body.items.some((i) => i.key === "goat")).toBe(false);
    expect(body.items.find((i) => i.key === "month-champion")!.tiers[0]).toEqual({ threshold: 1, points: 40, label: "топ-100", labelEn: "top 100" });
    expect(body.items.find((i) => i.key === "bullseye")!.tiers[0]).toEqual({ threshold: 10, points: 40, label: null, labelEn: null });
  });
});
