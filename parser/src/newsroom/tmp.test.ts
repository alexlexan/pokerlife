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
    const res = cleanTmp(d, 0);
    expect(res.removed.sort()).toEqual(["nr-digest-extra.txt", "nr-post-source-x.txt", "nr-writer-1-abc.json"]);
    expect(fs.readdirSync(d).sort()).toEqual(["nr-dir.json", "nr-keep.log", "other.json"]);
  });

  it("removes a symlink itself, never its target", () => {
    const d = mk();
    const target = path.join(mk(), "precious.json");
    fs.writeFileSync(target, "keep");
    fs.symlinkSync(target, path.join(d, "nr-evil.json"));
    expect(cleanTmp(d, 0).removed).toEqual(["nr-evil.json"]);
    expect(fs.readFileSync(target, "utf8")).toBe("keep");
  });

  it("keeps files younger than the minimum age (another session may still use them)", () => {
    const d = mk();
    fs.writeFileSync(path.join(d, "nr-post-source-x.txt"), "owner text");
    fs.writeFileSync(path.join(d, "nr-old.json"), "x");
    const old = new Date(Date.now() - 4 * 60 * 60 * 1000);
    fs.utimesSync(path.join(d, "nr-old.json"), old, old);
    const res = cleanTmp(d);
    expect(res.removed).toEqual(["nr-old.json"]);
    expect(res.kept).toEqual(["nr-post-source-x.txt"]);
  });

  it("keeps the owner's /post source text for 72 h (a chat session has no cap), then removes it", () => {
    const d = mk();
    const at = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000);
    fs.writeFileSync(path.join(d, "nr-post-source-a.txt"), "x");
    fs.utimesSync(path.join(d, "nr-post-source-a.txt"), at(5), at(5));
    fs.writeFileSync(path.join(d, "nr-post-source-b.txt"), "x");
    fs.utimesSync(path.join(d, "nr-post-source-b.txt"), at(80), at(80));
    const res = cleanTmp(d);
    expect(res.removed).toEqual(["nr-post-source-b.txt"]);
    expect(res.kept).toEqual(["nr-post-source-a.txt"]);
  });

  it("keeps the digest's extra lines for 7 days (a release or /rules-review writes them hours before the digest)", () => {
    const d = mk();
    const at = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000);
    fs.writeFileSync(path.join(d, "nr-digest-extra.txt"), "x");
    fs.utimesSync(path.join(d, "nr-digest-extra.txt"), at(10), at(10));
    expect(cleanTmp(d).kept).toEqual(["nr-digest-extra.txt"]);
    fs.utimesSync(path.join(d, "nr-digest-extra.txt"), at(24 * 8), at(24 * 8));
    expect(cleanTmp(d).removed).toEqual(["nr-digest-extra.txt"]);
  });
});
