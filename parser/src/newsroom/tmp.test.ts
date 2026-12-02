// parser/src/newsroom/tmp.test.ts
import { describe, it, expect, afterEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { cleanTmp } from "./tmp";

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true }); });
const mk = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "nr-clean-test-")); dirs.push(d); return d; };

describe("cleanTmp (`tmp clean`, stage 0)", () => {
  it("removes the agents' nr-* temp files (.json and the digest's extra .txt), nothing else", () => {
    const d = mk();
    for (const f of ["nr-writer-1-abc.json", "nr-digest-extra.txt", "nr-post-source-x.txt", "other.json", "nr-keep.log"]) fs.writeFileSync(path.join(d, f), "x");
    fs.mkdirSync(path.join(d, "nr-dir.json"));
    const res = cleanTmp(d);
    expect(res.removed.sort()).toEqual(["nr-digest-extra.txt", "nr-post-source-x.txt", "nr-writer-1-abc.json"]);
    expect(fs.readdirSync(d).sort()).toEqual(["nr-dir.json", "nr-keep.log", "other.json"]);
  });

  it("removes a symlink itself, never its target", () => {
    const d = mk();
    const target = path.join(mk(), "precious.json");
    fs.writeFileSync(target, "keep");
    fs.symlinkSync(target, path.join(d, "nr-evil.json"));
    expect(cleanTmp(d).removed).toEqual(["nr-evil.json"]);
    expect(fs.readFileSync(target, "utf8")).toBe("keep");
  });
});
