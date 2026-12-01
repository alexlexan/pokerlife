import { describe, it, expect, vi } from "vitest";
import { createAgentApi, ApiError } from "./agentApi";

function fakeFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
}

describe("createAgentApi", () => {
  it("sends the agent secret and JSON body", async () => {
    const fetchImpl = fakeFetch(201, { slug: "x" });
    const api = createAgentApi({ baseUrl: "http://api", secret: "s3cr3t", fetchImpl });
    await expect(api.post("/agent/posts", { a: 1 })).resolves.toEqual({ slug: "x" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api/agent/posts");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["x-agent-secret"]).toBe("s3cr3t");
    expect(init.body).toBe('{"a":1}');
  });

  it("throws ApiError with status and server message", async () => {
    const api = createAgentApi({ baseUrl: "http://api", secret: "s", fetchImpl: fakeFetch(400, { error: "unknown: player:x" }) });
    await expect(api.get("/agent/players")).rejects.toEqual(new ApiError(400, "unknown: player:x"));
  });

  it("refuses to start without a secret", () => {
    expect(() => createAgentApi({ baseUrl: "http://api", secret: "" })).toThrow("AGENT_SECRET is not set");
  });
});
