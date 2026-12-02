import { describe, it, expect } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { loadConfig, DEFAULT_CONFIG } from "./config";

const write = (obj: unknown) => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cfg-")), "config.json");
  fs.writeFileSync(f, JSON.stringify(obj));
  return f;
};

describe("loadConfig", () => {
  it("merges the file over defaults", () => {
    expect(loadConfig(write({ publish: true, maxPostsPerRun: 3 }))).toEqual({ ...DEFAULT_CONFIG, publish: true, maxPostsPerRun: 3 });
  });
  it("uses defaults when the file is missing", () => {
    expect(loadConfig("/nonexistent/config.json")).toEqual(DEFAULT_CONFIG);
  });
  it("rejects wrong types with the key name", () => {
    expect(() => loadConfig(write({ publish: "yes" }))).toThrow("newsroom/config.json: publish must be boolean");
    expect(() => loadConfig(write({ concurrency: 0 }))).toThrow("newsroom/config.json: concurrency must be a positive integer");
  });
});
