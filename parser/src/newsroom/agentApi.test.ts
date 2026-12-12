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

describe("createAgentApi audit headers", () => {
  const headersOf = (f: ReturnType<typeof fakeFetch>, i = 0) => (f.mock.calls[i] as unknown as [string, RequestInit])[1].headers as Record<string, string>;

  it("sends x-agent-name / x-agent-note on every write, URI-encoded (ASCII-safe)", async () => {
    const fetchImpl = fakeFetch(200, {});
    const api = createAgentApi({ baseUrl: "http://api", secret: "s", fetchImpl, audit: { agent: "writer-1", note: "правка: стиль & термины" } });
    await api.post("/a", {});
    await api.put("/a", {});
    await api.patch("/a", {});
    await api.del("/a");
    for (let i = 0; i < 4; i++) {
      const h = headersOf(fetchImpl, i);
      expect(h["x-agent-name"]).toBe("writer-1");
      expect(decodeURIComponent(h["x-agent-note"])).toBe("правка: стиль & термины");
      expect(h["x-agent-note"]).toMatch(/^[\x20-\x7e]+$/);
    }
  });

  it("does not send them on GET", async () => {
    const fetchImpl = fakeFetch(200, {});
    const api = createAgentApi({ baseUrl: "http://api", secret: "s", fetchImpl, audit: { agent: "writer-1", note: "n" } });
    await api.get("/a");
    expect(headersOf(fetchImpl)).not.toHaveProperty("x-agent-name");
    expect(headersOf(fetchImpl)).not.toHaveProperty("x-agent-note");
  });

  it("omits absent fields and caps the note at 120 characters before encoding", async () => {
    const fetchImpl = fakeFetch(200, {});
    const api = createAgentApi({ baseUrl: "http://api", secret: "s", fetchImpl, audit: { note: "я".repeat(500) } });
    await api.post("/a", {});
    const h = headersOf(fetchImpl);
    expect(h).not.toHaveProperty("x-agent-name");
    expect(decodeURIComponent(h["x-agent-note"])).toBe("я".repeat(120));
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

  it("nr-admin sends the operator secret when it is configured", () => {
    expect(agentSecretFromEnv({ AGENT_SECRET: "full", AGENT_ADMIN_SECRET: "admin", NEWSROOM_OPERATOR: "1" })).toBe("admin");
    expect(agentSecretFromEnv({ AGENT_SECRET: "full", NEWSROOM_OPERATOR: "1" })).toBe("full");
    expect(agentSecretFromEnv({ AGENT_SECRET: "full", AGENT_ADMIN_SECRET: "admin" })).toBe("full");
  });
});
