import { describe, expect, it } from "vitest";
import { sameKey, urlBase64ToUint8Array } from "./push-key";

describe("urlBase64ToUint8Array", () => {
  it("decodes base64url without padding", () => {
    // "+/8" in base64 = 0xfb 0xff; base64url writes it "-_8"
    expect(Array.from(urlBase64ToUint8Array("-_8"))).toEqual([0xfb, 0xff]);
  });

  it("decodes padded and unpadded input the same", () => {
    expect(Array.from(urlBase64ToUint8Array("aGk"))).toEqual([104, 105]);
    expect(Array.from(urlBase64ToUint8Array("aGk="))).toEqual([104, 105]);
  });

  it("gives a 65-byte uncompressed P-256 key for a VAPID public key", () => {
    const key = "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";
    const bytes = urlBase64ToUint8Array(key);
    expect(bytes).toHaveLength(65);
    expect(bytes[0]).toBe(0x04);
  });
});

describe("sameKey", () => {
  const key = new Uint8Array([4, 1, 2]);
  it("matches equal bytes", () => {
    expect(sameKey(new Uint8Array([4, 1, 2]).buffer, key)).toBe(true);
  });
  it("rejects other bytes, other length and no key", () => {
    expect(sameKey(new Uint8Array([4, 1, 3]).buffer, key)).toBe(false);
    expect(sameKey(new Uint8Array([4, 1]).buffer, key)).toBe(false);
    expect(sameKey(null, key)).toBe(false);
  });
});
