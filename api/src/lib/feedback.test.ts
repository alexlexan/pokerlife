import { describe, it, expect } from "vitest";
import { clientIp, createRateLimiter, sniffImage, validateFeedback } from "./feedback";

describe("sniffImage", () => {
  it("recognises PNG, JPEG and WebP by their first bytes only", () => {
    expect(sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))?.ext).toBe("png");
    expect(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xdb]))?.ext).toBe("jpg");
    expect(sniffImage(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP")]))?.ext).toBe("webp");
    expect(sniffImage(Buffer.from("GIF89a"))).toBeNull();
    expect(sniffImage(Buffer.from("<svg/>"))).toBeNull();
    expect(sniffImage(Buffer.alloc(0))).toBeNull();
  });
});

describe("createRateLimiter", () => {
  it("blocks after `limit` hits inside the window and frees the key once it passes", () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: () => t });
    rl.hit("a");
    rl.hit("a");
    expect(rl.blocked("a")).toBe(true);
    expect(rl.blocked("b")).toBe(false);
    t = 1001;
    expect(rl.blocked("a")).toBe(false);
  });
});

describe("clientIp", () => {
  it("X-Real-IP, then the first X-Forwarded-For, then the socket", () => {
    expect(clientIp({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "5.6.7.8" }, "::1")).toBe("1.2.3.4");
    expect(clientIp({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" }, "::1")).toBe("5.6.7.8");
    expect(clientIp({}, "::1")).toBe("::1");
  });
});

describe("validateFeedback", () => {
  it("drops partner-only fields from a bug report and normalises the viewport", () => {
    const r = validateFeedback({ kind: "BUG", text: "x", name: "N", company: "C", interest: ["series"], viewport: "390×844" });
    expect(r).toMatchObject({ ok: true, data: { name: null, company: null, interest: [], viewport: "390x844" } });
  });
  it("blank optional strings become null", () => {
    expect(validateFeedback({ kind: "IDEA", text: "x", contact: "  " })).toMatchObject({ ok: true, data: { contact: null } });
  });
  it("not an object → invalid_body", () => {
    expect(validateFeedback([1])).toMatchObject({ ok: false, error: "invalid_body" });
  });
});
