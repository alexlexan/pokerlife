// parser/src/newsroom/args.test.ts
import { describe, it, expect } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { parseArgs, readJsonInput } from "./args";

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
