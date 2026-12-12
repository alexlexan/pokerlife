import { describe, it, expect } from "vitest";
import { clientIp, createRateLimiter, isPrivateAddress, sniffImage, validateFeedback } from "./feedback";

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

describe("isPrivateAddress", () => {
  it.each(["10.1.2.3", "172.16.0.1", "192.168.1.1", "127.0.0.1", "169.254.1.1", "100.64.0.1", "100.127.255.1",
    "::1", "fd12::1", "fe80::1", "febf::1", "::ffff:10.0.0.1", "10.0.0.1:5432", "[fd00::1]:80"])("private: %s", (ip) =>
    expect(isPrivateAddress(ip)).toBe(true));
  it.each(["5.6.7.8", "100.63.0.1", "100.128.0.1", "172.32.0.1", "2a00:1450::1", "[2a00::1]:443", "8.8.8.8:53"])("public: %s", (ip) =>
    expect(isPrivateAddress(ip)).toBe(false));
});

describe("clientIp", () => {
  it("behind the ingress: the entry it appended (rightmost), never what the client wrote", () => {
    // the client sent X-Real-IP and its own X-Forwarded-For; the ingress appended the real address
    expect(clientIp({ "x-real-ip": "6.6.6.6", "x-forwarded-for": "6.6.6.6, 5.6.7.8" }, "10.0.0.9")).toBe("5.6.7.8");
    expect(clientIp({ "x-forwarded-for": "5.6.7.8" }, "10.0.0.9")).toBe("5.6.7.8");
    // internal load-balancer hops after the ingress are skipped
    expect(clientIp({ "x-forwarded-for": "6.6.6.6, 5.6.7.8, 10.1.1.1, 172.16.0.2" }, "10.0.0.9")).toBe("5.6.7.8");
    expect(clientIp({ "x-forwarded-for": "10.1.1.1" }, "10.0.0.9")).toBe("10.1.1.1");
  });

  it("X-Real-IP only from the internal network without X-Forwarded-For (the web server relaying)", () => {
    expect(clientIp({ "x-real-ip": "1.2.3.4" }, "10.0.0.5")).toBe("1.2.3.4");
    expect(clientIp({ "x-real-ip": "1.2.3.4" }, "::ffff:172.20.0.3")).toBe("1.2.3.4");
    expect(clientIp({ "x-real-ip": "1.2.3.4" }, "203.0.113.7")).toBe("203.0.113.7");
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
