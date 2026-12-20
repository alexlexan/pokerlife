// parser/src/newsroom/media.test.ts
import { describe, it, expect, vi } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { uploadFromUrl, MAX_IMAGE_BYTES, isBlockedAddress, MAX_REDIRECTS, viewImage } from "./media";

/** Public DNS answer for every host: tests must never hit the real resolver. */
const lookup = vi.fn(async () => [{ address: "93.184.216.34", family: 4 }]);

/** image/jpeg = SOI + a SOF0 segment (1600×900), so image-size can read it. */
const MAGIC: Record<string, number[]> = {
  "image/jpeg": [0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x03, 0x84, 0x06, 0x40, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/gif": [0x47, 0x49, 0x46, 0x38],
};
const bytes = (n: number, type: string) => {
  const b = new Uint8Array(Math.max(n, 32));
  b.set(MAGIC[type] ?? [], 0);
  return b;
};
const img = (n: number, type = "image/jpeg", headers: Record<string, string> = {}) =>
  new Response(bytes(n, type), { status: 200, headers: { "content-type": type, ...headers } });

/** A real PNG header (signature + IHDR) so image-size can read the pixel size. */
const pngBytes = (w: number, h: number) => {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8); b.write("IHDR", 12, "latin1"); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20);
  return b;
};
const png = (w: number, h: number) => new Response(new Uint8Array(pngBytes(w, h)), { status: 200, headers: { "content-type": "image/png" } });

describe("uploadFromUrl", () => {
  it("returns the pixel size", async () => {
    const out = await uploadFromUrl("https://s/a.png", { lookup, fetchImpl: vi.fn(async () => png(1600, 900)), upload: vi.fn(async () => "u") });
    expect(out).toMatchObject({ width: 1600, height: 900 });
  });

  it("rejects an image too small for its role unless allowSmall", async () => {
    const run = (allowSmall?: boolean) => uploadFromUrl("https://s/a.png", { lookup, fetchImpl: vi.fn(async () => png(700, 480)), upload: vi.fn(async () => "u"), role: "post", allowSmall });
    await expect(run()).rejects.toThrow(/too small/);
    await expect(run(true)).resolves.toMatchObject({ width: 700 });
  });

  it("swaps the size of an EXIF-rotated JPEG (Orientation 6) and judges the displayed shape", async () => {
    // stored 4032×3024 landscape, Orientation=6 → shown as 3024×4032 portrait
    const tiff = [0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8, 0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0, 0, 0, 1, 0x00, 0x06, 0, 0, 0, 0, 0, 0];
    const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
    const app1 = [0xff, 0xe1, 0, exif.length + 2, ...exif];
    const sof = [0xff, 0xc0, 0x00, 0x11, 0x08, 3024 >> 8, 3024 & 255, 4032 >> 8, 4032 & 255, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01];
    const rotated = () => new Response(new Uint8Array([0xff, 0xd8, ...app1, ...sof, ...new Array(16).fill(0)]), { headers: { "content-type": "image/jpeg" } });
    await expect(uploadFromUrl("https://s/a.jpg", { lookup, fetchImpl: vi.fn(async () => rotated()), upload: vi.fn(async () => "u"), role: "post" }))
      .rejects.toThrow(/3024×4032/);
    await expect(uploadFromUrl("https://s/a.jpg", { lookup, fetchImpl: vi.fn(async () => rotated()), upload: vi.fn(async () => "u") }))
      .resolves.toMatchObject({ width: 3024, height: 4032 });
  });

  it("does not check the size when no role is given", async () => {
    await expect(uploadFromUrl("https://s/a.png", { lookup, fetchImpl: vi.fn(async () => png(120, 120)), upload: vi.fn(async () => "u") }))
      .resolves.toMatchObject({ url: "u", width: 120, height: 120 });
  });

  it("rejects an image whose size cannot be read", async () => {
    const noSof = new Response(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), { headers: { "content-type": "image/jpeg" } });
    await expect(uploadFromUrl("https://s/a.jpg", { lookup, fetchImpl: vi.fn(async () => noSof), upload: vi.fn(async () => "u") }))
      .rejects.toThrow(/cannot read image size of image\/jpeg: .+/);
  });

  it("downloads an image and stores it under a content-hash key", async () => {
    const upload = vi.fn(async (_b: Buffer, key: string) => `https://cdn/${key}`);
    const out = await uploadFromUrl("https://site/a.jpg", { lookup, fetchImpl: vi.fn(async () => img(32)), upload });
    expect(out.url).toMatch(/^https:\/\/cdn\/assets\/library\/[0-9a-f]{16}\.jpg$/);
    expect(upload.mock.calls[0][2]).toBe("image/jpeg");
  });

  it("passes a timeout signal to fetch", async () => {
    const fetchImpl = vi.fn(async () => img(32));
    await uploadFromUrl("https://site/a.jpg", { lookup, fetchImpl, upload: vi.fn(async () => "u") });
    expect((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].signal).toBeInstanceOf(AbortSignal);
  });

  it("rejects non-images, svg and unknown image types", async () => {
    for (const t of ["text/html", "image/svg+xml", "image/x-icon"]) {
      await expect(uploadFromUrl("https://site/a", { lookup, fetchImpl: vi.fn(async () => img(32, t)), upload: vi.fn() }))
        .rejects.toThrow("not a supported image");
    }
  });

  it("rejects files over the size limit, by content-length before reading", async () => {
    const res = img(32, "image/jpeg", { "content-length": String(MAX_IMAGE_BYTES + 1) });
    const text = vi.spyOn(res, "arrayBuffer");
    await expect(uploadFromUrl("https://site/a.jpg", { lookup, fetchImpl: vi.fn(async () => res), upload: vi.fn() })).rejects.toThrow("image too large");
    expect(text).not.toHaveBeenCalled();
  });

  it("aborts while reading when the body exceeds the limit without content-length", async () => {
    await expect(uploadFromUrl("https://site/a.jpg", { lookup, fetchImpl: vi.fn(async () => img(MAX_IMAGE_BYTES + 1)), upload: vi.fn() }))
      .rejects.toThrow("image too large");
  });

  it("rejects HTTP errors", async () => {
    await expect(uploadFromUrl("https://site/a.jpg", { lookup, fetchImpl: vi.fn(async () => new Response("", { status: 403 })), upload: vi.fn() }))
      .rejects.toThrow("download failed: 403");
  });

  it("rejects content whose bytes are not an image, whatever the header says", async () => {
    const fake = new Response(new TextEncoder().encode("<html>not a jpeg at all</html>"), { headers: { "content-type": "image/jpeg" } });
    await expect(uploadFromUrl("https://site/a.jpg", { lookup, fetchImpl: vi.fn(async () => fake), upload: vi.fn() }))
      .rejects.toThrow("not a supported image (declared image/jpeg)");
  });

  it.each([
    "file:///etc/passwd", "ftp://x/a.jpg", "http://localhost/a.jpg", "http://127.0.0.1/a.jpg", "http://127.9.9.9/a.jpg",
    "http://[::1]/a.jpg", "http://0.0.0.0/a.jpg", "http://10.1.2.3/a.jpg", "http://172.16.0.1/a.jpg", "http://172.31.255.255/a.jpg",
    "http://192.168.1.1/a.jpg", "http://169.254.169.254/latest/meta-data", "not a url",
  ])("refuses %s without fetching", async (u) => {
    const fetchImpl = vi.fn();
    await expect(uploadFromUrl(u, { lookup, fetchImpl, upload: vi.fn() })).rejects.toThrow(/refusing|invalid url/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("trusts the bytes, not a missing/odd content-type header", async () => {
    const res = new Response(bytes(32, "image/jpeg"), { status: 200, headers: { "content-type": "application/octet-stream" } });
    const upload = vi.fn(async (_b: Buffer, key: string) => `https://cdn/${key}`);
    const out = await uploadFromUrl("https://site/a", { lookup, fetchImpl: vi.fn(async () => res), upload });
    expect(out.url).toMatch(/\.jpg$/);
    expect(upload.mock.calls[0][2]).toBe("image/jpeg");
  });

  it("sends the source page as Referer when given", async () => {
    const fetchImpl = vi.fn(async () => img(32));
    await uploadFromUrl("https://cdn.site/a.jpg", { lookup, fetchImpl, upload: vi.fn(async () => "u"), referer: "https://www.site/news/1" });
    const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.headers as Record<string, string>).referer).toBe("https://www.site/news/1");
  });

  it("allows public addresses like 172.32.0.1", async () => {
    await expect(uploadFromUrl("http://172.32.0.1/a.jpg", { lookup, fetchImpl: vi.fn(async () => img(32)), upload: vi.fn(async () => "u") })).resolves.toMatchObject({ url: "u" });
  });
});

describe("uploadFromUrl content-type aliases", () => {
  it("accepts image/jpg as image/jpeg", async () => {
    const jpeg = bytes(32, "image/jpeg");
    const fetchImpl = (async () => new Response(jpeg, { status: 200, headers: { "content-type": "image/jpg" } })) as unknown as typeof fetch;
    const upload = vi.fn(async (_b: Buffer, key: string, type: string) => `https://cdn/${key}|${type}`);
    const out = await uploadFromUrl("https://pokerdb.thehendonmob.com/pictures/x.jpg", { lookup, fetchImpl, upload });
    expect(out.url).toMatch(/\.jpg\|image\/jpeg$/);
  });
});

describe("isBlockedAddress", () => {
  it.each([
    "127.0.0.1", "0.0.0.0", "10.0.0.1", "100.64.0.1", "100.127.255.255", "169.254.169.254", "172.16.0.1", "192.168.0.1",
    "192.0.0.170", "198.18.0.1", "224.0.0.1", "255.255.255.255",
    "::", "::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:10.0.0.1", "64:ff9b::a00:1", "fc00::1", "fd00:ec2::254", "fe80::1", "fec0::1", "ff02::1",
    "not-an-ip",
  ])("blocks %s", (ip) => expect(isBlockedAddress(ip)).toBe(true));

  it.each(["93.184.216.34", "8.8.8.8", "100.128.0.1", "172.32.0.1", "2606:4700::1111", "2a00:1450:4001::200e"])("allows %s", (ip) =>
    expect(isBlockedAddress(ip)).toBe(false));
});

describe("uploadFromUrl SSRF guard (DNS + redirects)", () => {
  const upload = () => vi.fn(async () => "u");
  const redirect = (location: string, status = 302) => new Response(null, { status, headers: { location } });

  it("resolves the host and refuses when any address is private", async () => {
    const fetchImpl = vi.fn();
    const evil = vi.fn(async () => [{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.5", family: 4 }]);
    await expect(uploadFromUrl("https://rebind.example/a.jpg", { lookup: evil, fetchImpl, upload: upload() })).rejects.toThrow(/refusing.*10\.0\.0\.5/);
    expect(evil).toHaveBeenCalledWith("rebind.example");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([["CGNAT", "100.64.1.1", 4], ["metadata", "169.254.169.254", 4], ["IPv6 loopback", "::1", 6], ["IPv6 ULA", "fd12::1", 6], ["IPv4-mapped", "::ffff:192.168.1.1", 6]])(
    "refuses a host resolving to %s", async (_n, address, family) => {
      const fetchImpl = vi.fn();
      await expect(uploadFromUrl("https://x.example/a.jpg", { lookup: vi.fn(async () => [{ address, family }]), fetchImpl, upload: upload() }))
        .rejects.toThrow(/refusing/);
      expect(fetchImpl).not.toHaveBeenCalled();
    });

  it("refuses when the host does not resolve", async () => {
    const lookupFail = vi.fn(async () => { throw Object.assign(new Error("getaddrinfo ENOTFOUND"), { code: "ENOTFOUND" }); });
    await expect(uploadFromUrl("https://nope.example/a.jpg", { lookup: lookupFail, fetchImpl: vi.fn(), upload: upload() })).rejects.toThrow(/ENOTFOUND|resolve/);
  });

  it("fetches with redirect: manual", async () => {
    const fetchImpl = vi.fn(async () => img(32));
    await uploadFromUrl("https://site/a.jpg", { lookup, fetchImpl, upload: upload() });
    expect((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].redirect).toBe("manual");
  });

  it("follows a redirect to a public host after re-validating it", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(redirect("/img/b.jpg")).mockResolvedValueOnce(redirect("https://cdn.example/c.jpg", 301)).mockResolvedValueOnce(img(32));
    await expect(uploadFromUrl("https://site.example/a.jpg", { lookup, fetchImpl, upload: upload() })).resolves.toMatchObject({ url: "u" });
    expect(fetchImpl.mock.calls.map((c) => String(c[0]))).toEqual(["https://site.example/a.jpg", "https://site.example/img/b.jpg", "https://cdn.example/c.jpg"]);
    expect(lookup).toHaveBeenCalledWith("cdn.example");
  });

  it.each(["http://127.0.0.1/x.jpg", "http://169.254.169.254/latest/meta-data", "file:///etc/passwd", "http://[::1]/a.jpg"])("refuses a redirect to %s", async (loc) => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(redirect(loc)).mockResolvedValue(img(32));
    await expect(uploadFromUrl("https://site.example/a.jpg", { lookup, fetchImpl, upload: upload() })).rejects.toThrow(/refusing/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("refuses a redirect to a host that resolves privately", async () => {
    const split = vi.fn(async (h: string) => [{ address: h === "inner.example" ? "192.168.0.10" : "93.184.216.34", family: 4 }]);
    const fetchImpl = vi.fn().mockResolvedValueOnce(redirect("https://inner.example/a.jpg")).mockResolvedValue(img(32));
    await expect(uploadFromUrl("https://site.example/a.jpg", { lookup: split, fetchImpl, upload: upload() })).rejects.toThrow(/refusing/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it(`gives up after ${MAX_REDIRECTS} redirects`, async () => {
    const fetchImpl = vi.fn(async () => redirect("https://site.example/again.jpg"));
    await expect(uploadFromUrl("https://site.example/a.jpg", { lookup, fetchImpl, upload: upload() })).rejects.toThrow("too many redirects");
    expect(fetchImpl).toHaveBeenCalledTimes(MAX_REDIRECTS + 1);
  });

  it("refuses a redirect without a location", async () => {
    await expect(uploadFromUrl("https://site.example/a.jpg", { lookup, fetchImpl: vi.fn(async () => new Response(null, { status: 302 })), upload: upload() }))
      .rejects.toThrow("redirect without a location");
  });
});

describe("viewImage (media view)", () => {
  const png = (() => {
    const b = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
    b.writeUInt32BE(13, 8);
    b.write("IHDR", 12, "latin1");
    b.writeUInt32BE(1080, 16);
    b.writeUInt32BE(1350, 20);
    return b;
  })();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nr-view-"));
  const ok = vi.fn(async () => new Response(new Uint8Array(png), { status: 200 }));

  it("saves one of our images for Read and gives its size", async () => {
    const r = await viewImage("https://life-ynoig.cdn.europe.novps.app/tg/a.png", { agent: "translator-1", dir, fetchImpl: ok as unknown as typeof fetch });
    expect(r).toMatchObject({ width: 1080, height: 1350 });
    expect(path.basename(r.path)).toMatch(/^nr-translator-1-view-[0-9a-f]{12}\.png$/);
    expect(fs.readFileSync(r.path).equals(png)).toBe(true);
    expect(ok).toHaveBeenCalledWith("https://life-ynoig.cdn.europe.novps.app/tg/a.png", expect.objectContaining({ redirect: "error" }));
  });
  it("the host of S3_PUBLIC_URL counts as ours", async () => {
    await expect(viewImage("https://cdn.example.com/a.png", { agent: "t", dir, publicUrl: "https://cdn.example.com", fetchImpl: ok as unknown as typeof fetch })).resolves.toMatchObject({ width: 1080 });
  });
  it("never reads other sites, http or a bad agent name", async () => {
    const f = vi.fn();
    await expect(viewImage("https://evil.example.com/a.png", { agent: "t", dir, fetchImpl: f })).rejects.toThrow(/only our media/);
    await expect(viewImage("http://life-ynoig.cdn.europe.novps.app/a.png", { agent: "t", dir, fetchImpl: f })).rejects.toThrow(/only our media/);
    await expect(viewImage("https://life-ynoig.cdn.europe.novps.app/a.png", { agent: "../x", dir, fetchImpl: f })).rejects.toThrow(/--agent/);
    expect(f).not.toHaveBeenCalled();
  });
  it("not an image → error", async () => {
    const html = vi.fn(async () => new Response("<html>", { status: 200 }));
    await expect(viewImage("https://life-ynoig.cdn.europe.novps.app/a.png", { agent: "t", dir, fetchImpl: html as unknown as typeof fetch })).rejects.toThrow(/not an image/);
  });
});
