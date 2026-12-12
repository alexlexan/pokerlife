import { describe, expect, it } from "vitest";
import { ownKeyOf } from "./s3";

const env = { S3_PUBLIC_URL: "https://cdn.example/" } as NodeJS.ProcessEnv;

describe("ownKeyOf", () => {
  it("the key of our file under the prefix", () => {
    expect(ownKeyOf("https://cdn.example/avatars/u1/a.webp", "avatars/u1/", env)).toBe("avatars/u1/a.webp");
  });
  it("null for another user's file, a foreign host, a path trick or nothing", () => {
    expect(ownKeyOf("https://cdn.example/avatars/u2/a.webp", "avatars/u1/", env)).toBeNull();
    expect(ownKeyOf("https://lh3.googleusercontent.com/avatars/u1/a.webp", "avatars/u1/", env)).toBeNull();
    expect(ownKeyOf("https://cdn.example/avatars/u1/../u2/a.webp", "avatars/u1/", env)).toBeNull();
    expect(ownKeyOf(null, "avatars/u1/", env)).toBeNull();
    expect(ownKeyOf("https://cdn.example/avatars/u1/a.webp", "avatars/u1/", {} as NodeJS.ProcessEnv)).toBeNull();
  });
});
