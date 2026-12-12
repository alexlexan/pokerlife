import { describe, it, expect } from "vitest";
import { sniffImage, AVATAR_MAX_BYTES } from "./avatar";

const bytes = (...b: number[]) => Buffer.from([...b, ...new Array(16).fill(0)]);

describe("sniffImage", () => {
  it("recognizes webp, png, jpeg by magic bytes", () => {
    expect(sniffImage(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]))).toEqual({ ext: "webp", type: "image/webp" });
    expect(sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toEqual({ ext: "png", type: "image/png" });
    expect(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))).toEqual({ ext: "jpg", type: "image/jpeg" });
  });
  it("rejects anything else (svg, gif, html)", () => {
    expect(sniffImage(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(sniffImage(Buffer.from("GIF89a……………"))).toBeNull();
    expect(sniffImage(Buffer.alloc(0))).toBeNull();
  });
  it("limit is 1 MB", () => {
    expect(AVATAR_MAX_BYTES).toBe(1024 * 1024);
  });
});
