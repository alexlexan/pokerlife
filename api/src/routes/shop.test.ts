import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import shopRouter from "./shop";
import { fakePrisma } from "../../test/fakePrisma";
import { shopSchema } from "../contracts/shop";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use("/shop", shopRouter);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("GET /shop", () => {
  it("returns the catalog with what is left this month", async () => {
    h.db = fakePrisma({ "shopOrder.groupBy": [{ itemId: "ticket-5", _count: { _all: 7 } }] });
    const body = shopSchema.parse(await (await fetch(`${base}/shop`)).json());
    expect(body.items).toHaveLength(41);
    expect(body.items.find((i) => i.id === "ticket-5")).toMatchObject({ stock: 40, left: 33, usd: 5 });
    expect(body.items.find((i) => i.id === "ticket-50")).toMatchObject({ stock: 1, left: 1 });
    expect(body.items.find((i) => i.id === "frame-neon")).toMatchObject({ stock: null, left: null, slot: "FRAME" });
  });
});
