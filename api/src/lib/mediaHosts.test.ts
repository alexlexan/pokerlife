import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_MEDIA_HOSTS, mediaHosts, mediaUrlError } from "./mediaHosts";
import { parseFields } from "./fields";

describe("mediaHosts", () => {
  it("is the defaults when nothing is configured", () => {
    expect(mediaHosts(undefined, undefined)).toEqual(DEFAULT_MEDIA_HOSTS);
    expect(mediaHosts(" ", "")).toEqual(DEFAULT_MEDIA_HOSTS);
  });
  it("adds MEDIA_HOSTS (comma-separated) to the defaults", () => {
    expect(mediaHosts("a.example.com, B.example.com", undefined)).toEqual([...DEFAULT_MEDIA_HOSTS, "a.example.com", "b.example.com"]);
  });
  it("adds the host of S3_PUBLIC_URL (what our uploaders return), ignoring a bad value", () => {
    expect(mediaHosts(undefined, "https://s3.novps.io/pokerlife-stories")).toEqual([...DEFAULT_MEDIA_HOSTS, "s3.novps.io"]);
    expect(mediaHosts("x.example.com", "https://Media.Example.com/")).toEqual([...DEFAULT_MEDIA_HOSTS, "media.example.com", "x.example.com"]);
    expect(mediaHosts(undefined, "not a url")).toEqual(DEFAULT_MEDIA_HOSTS);
    // no duplicates when the env repeats a default
    expect(mediaHosts(DEFAULT_MEDIA_HOSTS[0], `https://${DEFAULT_MEDIA_HOSTS[0]}`)).toEqual(DEFAULT_MEDIA_HOSTS);
  });
  it("defaults to the CDN and both S3 hosts", () => {
    expect(DEFAULT_MEDIA_HOSTS).toEqual(["life-ynoig.cdn.europe.novps.app", "s3.europe.novps.app", "nl.s3.novps.app"]);
  });
  it("reads process.env when called without arguments", () => {
    const saved = { m: process.env.MEDIA_HOSTS, s: process.env.S3_PUBLIC_URL };
    process.env.MEDIA_HOSTS = "env.example.com";
    process.env.S3_PUBLIC_URL = "https://pub.example.com/bucket";
    try {
      expect(mediaHosts()).toEqual([...DEFAULT_MEDIA_HOSTS, "pub.example.com", "env.example.com"]);
      expect(mediaUrlError("mediaUrls", "https://pub.example.com/bucket/a.jpg")).toBeNull();
    } finally {
      for (const [k, v] of [["MEDIA_HOSTS", saved.m], ["S3_PUBLIC_URL", saved.s]] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
  // The web's next/image allow-list (web/src/lib/image-hosts.ts) must serve every media host we accept.
  const webHosts = join(__dirname, "../../../web/src/lib/image-hosts.ts");
  it.skipIf(!existsSync(webHosts))("stays in sync with web/src/lib/image-hosts.ts", () => {
    const src = readFileSync(webHosts, "utf8");
    for (const h of DEFAULT_MEDIA_HOSTS) expect(src).toContain(`"${h}"`);
  });
});

describe("mediaUrlError", () => {
  const hosts = ["cdn.example.com"];
  it("accepts https URLs on our hosts", () => {
    expect(mediaUrlError("photoUrl", "https://cdn.example.com/players/a.jpg", hosts)).toBeNull();
    expect(mediaUrlError("photoUrl", "https://CDN.example.com/a.jpg", hosts)).toBeNull();
  });
  it("rejects other hosts, http and garbage, pointing at NR media upload", () => {
    for (const url of ["https://pokerdb.thehendonmob.com/a.jpg", "http://cdn.example.com/a.jpg", "cdn.example.com/a.jpg", "https://cdn.example.com.evil.io/a.jpg"]) {
      const err = mediaUrlError("photoUrl", url, hosts);
      expect(err).toContain("photoUrl must be an https URL on our media CDN (cdn.example.com)");
      expect(err).toContain("NR media upload");
    }
  });
});

describe("parseFields mediaUrl", () => {
  it("validates the host and still allows null (clear)", () => {
    const spec = { coverUrl: "mediaUrl" } as const;
    expect(parseFields({ coverUrl: `https://${DEFAULT_MEDIA_HOSTS[0]}/c.jpg` }, spec)).toEqual({
      data: { coverUrl: `https://${DEFAULT_MEDIA_HOSTS[0]}/c.jpg` },
    });
    expect(parseFields({ coverUrl: null }, spec)).toEqual({ data: { coverUrl: null } });
    expect(parseFields({ coverUrl: 5 }, spec)).toEqual({ error: "coverUrl must be a string" });
    expect(parseFields({ coverUrl: "https://example.com/c.jpg" }, spec)).toHaveProperty("error", expect.stringContaining("NR media upload"));
  });
});
