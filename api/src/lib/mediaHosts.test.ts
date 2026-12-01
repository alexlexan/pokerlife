import { describe, it, expect } from "vitest";
import { DEFAULT_MEDIA_HOSTS, mediaHosts, mediaUrlError } from "./mediaHosts";
import { parseFields } from "./fields";

describe("mediaHosts", () => {
  it("reads a comma-separated env, else the default CDN host", () => {
    expect(mediaHosts(undefined)).toEqual(DEFAULT_MEDIA_HOSTS);
    expect(mediaHosts(" ")).toEqual(DEFAULT_MEDIA_HOSTS);
    expect(mediaHosts("a.example.com, B.example.com")).toEqual(["a.example.com", "b.example.com"]);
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
