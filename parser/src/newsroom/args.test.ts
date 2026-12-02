// parser/src/newsroom/args.test.ts
import { describe, it, expect } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { STATUSES, FLOWS } from "./card";
import { needPos, parseLimit, parseEnum, parseArgs, readJsonInput } from "./args";

describe("parseArgs", () => {
  it("splits command, positionals and flags", () => {
    expect(parseArgs(["cards", "list", "--status", "found", "--limit", "5", "--dry-run"])).toEqual({
      cmd: "cards list", positional: [], flags: { status: "found", limit: "5", "dry-run": true },
    });
    expect(parseArgs(["cards", "get", "abc"])).toEqual({ cmd: "cards get", positional: ["abc"], flags: {} });
    expect(parseArgs(["recent", "--hours=24"])).toEqual({ cmd: "recent", positional: [], flags: { hours: "24" } });
  });
});

describe("readJsonInput", () => {
  it("reads --json inline", () => {
    expect(readJsonInput({ json: '{"a":1}' })).toEqual({ a: 1 });
  });
  it("reads --json-file", () => {
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "j-")), "x.json");
    fs.writeFileSync(f, '{"b":2}');
    expect(readJsonInput({ "json-file": f })).toEqual({ b: 2 });
  });
  it("fails clearly without input", () => {
    expect(() => readJsonInput({})).toThrow("pass --json '<object>' or --json-file <path>");
  });
});

describe("cli input helpers", () => {
  it("needPos returns the positional or explains what is missing", () => {
    expect(needPos(["abc"], 0, "<id>")).toBe("abc");
    expect(() => needPos([], 0, "<id>")).toThrow("missing <id>");
  });
  it("parseLimit accepts 1..100 integers", () => {
    expect(parseLimit(undefined)).toBeUndefined();
    expect(parseLimit("25")).toBe(25);
    for (const bad of ["0", "-1", "101", "x", "2.5", true as const]) expect(() => parseLimit(bad)).toThrow("--limit");
  });
  it("parseEnum validates against a list", () => {
    expect(parseEnum("status", "ready", STATUSES)).toBe("ready");
    expect(parseEnum("flow", undefined, FLOWS)).toBeUndefined();
    expect(() => parseEnum("status", "nope", STATUSES)).toThrow(/--status.*draft/);
  });
});
