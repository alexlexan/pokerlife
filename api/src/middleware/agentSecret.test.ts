// api/src/middleware/agentSecret.test.ts
import { describe, it, expect, beforeEach, vi } from "vitest";
import { requireAgentSecret } from "./agentSecret";

function run(header: string | undefined) {
  const req = { headers: header === undefined ? {} : { "x-agent-secret": header } } as never;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  requireAgentSecret(req, res as never, next);
  return { res, next };
}

describe("requireAgentSecret", () => {
  beforeEach(() => {
    process.env.AGENT_SECRET = "agent-secret-123";
    process.env.SYNC_SECRET = "sync-secret-456";
  });

  it("passes with the agent secret", () => {
    const { next, res } = run("agent-secret-123");
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("rejects a missing header", () => {
    const { next, res } = run(undefined);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("rejects the parser's SYNC_SECRET", () => {
    const { next, res } = run("sync-secret-456");
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("rejects everything when AGENT_SECRET is not configured", () => {
    delete process.env.AGENT_SECRET;
    const { next, res } = run("");
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("returns 401 for a multibyte header with equal char length", () => {
    process.env.AGENT_SECRET = "x";
    const { next, res } = run("é");
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});
