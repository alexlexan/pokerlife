import { describe, it, expect, vi } from "vitest";
import { createAgentApi, ApiError, agentSecretFromEnv } from "./agentApi";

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
    await expect(api.get("/agent/players")).rejects.toEqual(new ApiError(400, "unknown: player:x", "unknown: player:x"));
  });

  it("refuses to start without a secret", () => {
    expect(() => createAgentApi({ baseUrl: "http://api", secret: "" })).toThrow("AGENT_SECRET is not set");
  });

  it("turns a non-JSON error body into ApiError with the text (max 200 chars)", async () => {
    const f = async () => new Response("<html>" + "x".repeat(500) + "</html>", { status: 502, statusText: "Bad Gateway" });
    const api = createAgentApi({ baseUrl: "http://api", secret: "s", fetchImpl: f as unknown as typeof fetch });
    const err = await api.get("/x").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(502);
    expect(err.message).toHaveLength(200);
    const empty = async () => new Response("", { status: 504, statusText: "Gateway Timeout" });
    const api2 = createAgentApi({ baseUrl: "http://api", secret: "s", fetchImpl: empty as unknown as typeof fetch });
    await expect(api2.get("/x")).rejects.toEqual(new ApiError(504, "Gateway Timeout"));
  });

  it("prefers the human message of the { error, message } format", async () => {
    const api = createAgentApi({ baseUrl: "http://api", secret: "s", fetchImpl: fakeFetch(404, { error: "not_found", message: "Player not found" }) });
    await expect(api.get("/agent/players/x")).rejects.toEqual(new ApiError(404, "Player not found", "not_found"));
  });

  it("keeps the code on the error", async () => {
    const api = createAgentApi({ baseUrl: "http://api", secret: "s", fetchImpl: fakeFetch(409, { error: "conflict", message: "Already exists" }) });
    const err = await api.get("/x").catch((e) => e);
    expect(err.code).toBe("conflict");
  });

  it("stringifies a non-string error field", async () => {
    const api = createAgentApi({ baseUrl: "http://api", secret: "s", fetchImpl: fakeFetch(400, { error: { code: 1 } }) });
    await expect(api.get("/x")).rejects.toEqual(new ApiError(400, '{"code":1}'));
  });
});

describe("agentSecretFromEnv", () => {
  it("uses AGENT_SECRET by default", () => {
    expect(agentSecretFromEnv({ AGENT_SECRET: "full", AGENT_EDIT_SECRET: "edit" })).toBe("full");
  });

  it("uses AGENT_EDIT_SECRET for NEWSROOM_ROLE=editor when it is set", () => {
    expect(agentSecretFromEnv({ AGENT_SECRET: "full", AGENT_EDIT_SECRET: "edit", NEWSROOM_ROLE: "editor" })).toBe("edit");
  });

  it("falls back to AGENT_SECRET for the editor role without AGENT_EDIT_SECRET", () => {
    expect(agentSecretFromEnv({ AGENT_SECRET: "full", NEWSROOM_ROLE: "editor" })).toBe("full");
  });

  it("is empty when nothing is configured", () => {
    expect(agentSecretFromEnv({})).toBe("");
  });
});
