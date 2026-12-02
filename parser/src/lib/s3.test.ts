import { describe, it, expect } from "vitest";
import { extToContentType } from "./s3";

describe("extToContentType", () => {
  it("maps modern image formats", () => {
    expect(extToContentType(".webp")).toBe("image/webp");
    expect(extToContentType(".avif")).toBe("image/avif");
  });
  it("keeps the existing mappings and the fallback", () => {
    expect(extToContentType(".jpg")).toBe("image/jpeg");
    expect(extToContentType(".mp4")).toBe("video/mp4");
    expect(extToContentType(".xyz")).toBe("application/octet-stream");
  });
});
