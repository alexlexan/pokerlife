import { describe, it, expect } from "vitest";
import { logLine, headerText, requestId, fieldNames } from "./requestLog";

describe("logLine", () => {
  it("logs method, path, status, ms and request id", () => {
    const l = JSON.parse(logLine({ method: "GET", path: "/posts", status: 200, ms: 12.3, id: "r1" }));
    expect(l).toMatchObject({ method: "GET", path: "/posts", status: 200, ms: 12, id: "r1" });
    expect(l.agent).toBeUndefined();
  });

  it("adds the field names (not values) of agent writes", () => {
    const l = JSON.parse(logLine({ method: "PATCH", path: "/agent/posts/x/edit", status: 200, ms: 5, id: "r2", body: { title: "secret text", textEn: "x" } }));
    expect(l.agent).toBe(true);
    expect(l.fields).toEqual(["textEn", "title"]);
    expect(JSON.stringify(l)).not.toContain("secret text");
  });

  it("records who made an agent write and why", () => {
    const l = JSON.parse(logLine({
      method: "PATCH", path: "/agent/posts/x/edit", status: 200, ms: 5, id: "r3",
      body: { textRu: "body text must not leak" }, agentName: "proofreader", note: "fix player name",
    }));
    expect(l).toMatchObject({ agent: true, agentName: "proofreader", note: "fix player name", fields: ["textRu"] });
    expect(JSON.stringify(l)).not.toContain("body text must not leak");
  });

  it("omits agentName/note when absent and on non-agent requests", () => {
    const w = JSON.parse(logLine({ method: "POST", path: "/agent/cards", status: 201, ms: 1, id: "r4", body: {} }));
    expect(w).not.toHaveProperty("agentName");
    expect(w).not.toHaveProperty("note");
    const r = JSON.parse(logLine({ method: "GET", path: "/posts", status: 200, ms: 1, id: "r5", agentName: "x", note: "y" }));
    expect(r).not.toHaveProperty("agentName");
    expect(r).not.toHaveProperty("note");
  });

  it("does not treat agent GETs as writes", () => {
    const l = JSON.parse(logLine({ method: "GET", path: "/agent/posts", status: 200, ms: 1, id: "r6", body: { a: 1 } }));
    expect(l.agent).toBeUndefined();
    expect(l.fields).toBeUndefined();
  });
});

describe("fieldNames", () => {
  it("lists sorted keys of plain objects only", () => {
    expect(fieldNames({ b: 1, a: 2 })).toEqual(["a", "b"]);
    expect(fieldNames([{ a: 1 }, { b: 2 }])).toEqual([]);
    expect(fieldNames("text")).toEqual([]);
    expect(fieldNames(null)).toEqual([]);
    expect(fieldNames(undefined)).toEqual([]);
  });

  it("caps the number of keys at 50 and each key at 40 chars", () => {
    const many = Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`k${String(i).padStart(2, "0")}`, i]));
    expect(fieldNames(many)).toHaveLength(50);
    expect(fieldNames({ ["x".repeat(500)]: 1 })).toEqual(["x".repeat(40)]);
  });
});

describe("logLine fields", () => {
  it("omits fields for rejected agent writes (status >= 400)", () => {
    for (const status of [400, 401, 413, 500]) {
      const l = JSON.parse(logLine({ method: "POST", path: "/agent/cards", status, ms: 1, id: "e", body: { a: 1 } }));
      expect(l.agent).toBe(true);
      expect(l).not.toHaveProperty("fields");
    }
  });

  it("logs no fields for an array body", () => {
    const l = JSON.parse(logLine({ method: "POST", path: "/agent/cards", status: 200, ms: 1, id: "a", body: [{ x: 1 }] }));
    expect(l.fields).toEqual([]);
  });
});

describe("headerText", () => {
  it("trims, strips control chars and caps at 120 chars", () => {
    expect(headerText("  proofreader \n")).toBe("proofreader");
    expect(headerText("a\u0000b\u001bc\u007fd")).toBe("abcd");
    expect(headerText("x".repeat(200))).toHaveLength(120);
  });
  it("decodes the CLI's percent-encoding so Russian notes are readable", () => {
    expect(headerText(encodeURIComponent("исправил имя игрока"))).toBe("исправил имя игрока");
    expect(headerText("fix%20name")).toBe("fix name");
  });
  it("keeps a malformed encoding as is", () => {
    expect(headerText("100%")).toBe("100%");
    expect(headerText("%E0%A4%A")).toBe("%E0%A4%A");
  });
  it("strips control chars smuggled in through the encoding and caps the decoded text", () => {
    expect(headerText("a%0D%0Ab%00c")).toBe("abc");
    expect(headerText(encodeURIComponent("я".repeat(300)))).toBe("я".repeat(120));
  });
  it("returns undefined for missing/empty/array-less values", () => {
    expect(headerText(undefined)).toBeUndefined();
    expect(headerText("   ")).toBeUndefined();
    expect(headerText(["first", "second"])).toBe("first");
  });
});

describe("requestId", () => {
  it("keeps a sane client id, replaces anything else", () => {
    expect(requestId("abc-123_X.y")).toBe("abc-123_X.y");
    expect(requestId("bad\r\nid")).toMatch(/^[0-9a-f-]{36}$/);
    expect(requestId("x".repeat(200))).toMatch(/^[0-9a-f-]{36}$/);
    expect(requestId(undefined)).toMatch(/^[0-9a-f-]{36}$/);
  });
});
