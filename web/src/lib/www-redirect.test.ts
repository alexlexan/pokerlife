import { describe, expect, it } from "vitest";
import { wwwRedirects } from "./www-redirect";

describe("wwwRedirects", () => {
  it("sends the www host to the canonical one, path kept, for good", () => {
    expect(wwwRedirects("https://poker-loop.com")).toEqual([
      {
        source: "/:path*",
        has: [{ type: "host", value: "www\\.poker-loop\\.com" }],
        destination: "https://poker-loop.com/:path*",
        permanent: true,
      },
    ]);
  });

  it("does nothing where it would loop or make no sense", () => {
    expect(wwwRedirects("https://www.example.com")).toEqual([]);
    expect(wwwRedirects("http://localhost:3000")).toEqual([]);
  });
});
