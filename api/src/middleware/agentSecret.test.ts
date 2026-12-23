// api/src/middleware/agentSecret.test.ts
import { describe, it, expect, beforeEach, vi } from "vitest";
import { requireAgentSecret, editorMayAccess, adminOnly } from "./agentSecret";

function run(header: string | undefined, method = "GET", path = "/players") {
  const req = { method, path, headers: header === undefined ? {} : { "x-agent-secret": header } } as never;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  requireAgentSecret(req, res as never, next);
  return { res, next };
}

describe("requireAgentSecret", () => {
  beforeEach(() => {
    process.env.AGENT_SECRET = "agent-secret-123";
    process.env.SYNC_SECRET = "sync-secret-456";
    delete process.env.AGENT_EDIT_SECRET;
    delete process.env.AGENT_ADMIN_SECRET;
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

describe("AGENT_EDIT_SECRET (editor role)", () => {
  beforeEach(() => {
    process.env.AGENT_SECRET = "agent-secret-123";
    process.env.AGENT_EDIT_SECRET = "edit-secret-789";
    delete process.env.AGENT_ADMIN_SECRET;
  });

  it("passes the editor on its routes", () => {
    const { next } = run("edit-secret-789", "PATCH", "/posts/some-slug/edit");
    expect(next).toHaveBeenCalledOnce();
  });

  it("is 403 forbidden outside the editor routes", () => {
    const { next, res } = run("edit-secret-789", "POST", "/players");
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "forbidden", message: expect.any(String) });
  });

  it("the full secret still reaches everything", () => {
    const { next } = run("agent-secret-123", "POST", "/players/merge");
    expect(next).toHaveBeenCalledOnce();
  });

  it("an unset AGENT_EDIT_SECRET grants nothing", () => {
    delete process.env.AGENT_EDIT_SECRET;
    const { next, res } = run("", "GET", "/players");
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});

describe("editorMayAccess", () => {
  it.each([
    ["GET", "/posts"],
    ["GET", "/posts/abc"],
    ["GET", "/recent"],
    ["PATCH", "/posts/abc/edit"],
    ["GET", "/state/scout%3Aproofread"],
    ["PUT", "/state/scout:proofread"],
    ["GET", "/state/newsroom%3Alessons-log"],
    ["PUT", "/state/newsroom%3Alessons-log"],
    ["GET", "/state/newsroom%3Arun-progress"],
    ["PUT", "/state/newsroom%3Arun-progress"],
    ["GET", "/players"],
    ["GET", "/names"],
    ["GET", "/names/find"],
    ["POST", "/names"],
  ])("allows %s %s", (m, p) => expect(editorMayAccess(m, p)).toBe(true));

  it.each([
    ["PATCH", "/posts/abc"],
    ["POST", "/posts"],
    ["GET", "/state/scout%3Apokernews"],
    ["PUT", "/state/tg%3Achannel"],
    ["PUT", "/state/newsroom%3Alast-run"],
    ["POST", "/players"],
    ["GET", "/players/abc"],
    ["POST", "/channels"],
    ["DELETE", "/streams/x"],
    ["GET", "/state/%E0%A4%A"],
    ["PATCH", "/names"],
    ["DELETE", "/names/x"],
  ])("denies %s %s", (m, p) => expect(editorMayAccess(m, p)).toBe(false));
});

describe("AGENT_ADMIN_SECRET (operator, nr-admin)", () => {
  beforeEach(() => {
    process.env.AGENT_SECRET = "agent-secret-123";
    process.env.AGENT_ADMIN_SECRET = "admin-secret-000";
    delete process.env.AGENT_EDIT_SECRET;
  });

  it("the agent secret is 403 on an operator route", () => {
    const { next, res } = run("agent-secret-123", "POST", "/players/merge");
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("other spellings of an operator route are refused too (Express matches them case-insensitively, slash-tolerant)", () => {
    for (const [m, p] of [["POST", "/players/merge/"], ["POST", "/Players/MERGE"], ["DELETE", "/players/x/results/"], ["PATCH", "/POSTS/abc/"], ["PUT", "/state/TG%3Ax"]]) {
      const { next, res } = run("agent-secret-123", m, p);
      expect(next, `${m} ${p}`).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(403);
    }
  });

  it("the agent secret is 403 on the shop orders (contacts, delivery), the admin secret passes", () => {
    for (const [m, p] of [["GET", "/shop/orders"], ["POST", "/shop/orders/o1/done"], ["POST", "/shop/orders/o1/cancel"], ["GET", "/Shop/Orders/"]]) {
      const { next, res } = run("agent-secret-123", m, p);
      expect(next, `${m} ${p}`).not.toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(403);
      expect(run("admin-secret-000", m, p).next).toHaveBeenCalledOnce();
    }
  });

  it("the agent secret still does the agents' work", () => {
    expect(run("agent-secret-123", "POST", "/players").next).toHaveBeenCalledOnce();
    expect(run("agent-secret-123", "PATCH", "/posts/x/edit").next).toHaveBeenCalledOnce();
  });

  it("the admin secret reaches operator routes", () => {
    expect(run("admin-secret-000", "POST", "/players/merge").next).toHaveBeenCalledOnce();
    expect(run("admin-secret-000", "GET", "/players").next).toHaveBeenCalledOnce();
  });

  it("without AGENT_ADMIN_SECRET the agent secret keeps full access (rollout)", () => {
    delete process.env.AGENT_ADMIN_SECRET;
    expect(run("agent-secret-123", "POST", "/players/merge").next).toHaveBeenCalledOnce();
  });
});

describe("adminOnly", () => {
  it.each([
    ["PATCH", "/posts/abc"],
    ["POST", "/players/merge"],
    ["DELETE", "/players/abc/results"],
    ["POST", "/channels"],
    ["DELETE", "/channels/abc"],
    ["POST", "/media-sources"],
    ["PATCH", "/media-sources/x"],
    ["DELETE", "/media-sources/x"],
    ["POST", "/streams"],
    ["PATCH", "/streams/x"],
    ["DELETE", "/streams/x"],
    ["DELETE", "/festivals/x"],
    ["POST", "/markets/m/resolve"],
    ["POST", "/markets/m/void"],
    ["POST", "/points/adjust"],
    ["GET", "/points/check"],
    ["PUT", "/state/tg%3Achannel"],
    ["PUT", "/state/tg:channel"],
    ["PUT", "/state/newsroom%3Afestivals-skip"],
    ["GET", "/feedback"],
    ["POST", "/feedback/f1/done"],
    ["GET", "/shop/orders"],
    ["POST", "/shop/orders/o1/done"],
    ["POST", "/shop/orders/o1/cancel"],
    ["POST", "/learn-videos"],
    ["PATCH", "/learn-videos/a/ru"],
    ["DELETE", "/learn-videos/a/ru"],
  ])("operator-only: %s %s", (m, p) => expect(adminOnly(m, p)).toBe(true));

  it.each([
    ["PATCH", "/posts/abc/edit"],
    ["POST", "/posts"],
    ["POST", "/players"],
    ["PATCH", "/players/abc"],
    ["POST", "/players/abc/results"],
    ["GET", "/media-sources"],
    ["GET", "/streams"],
    ["POST", "/festivals"],
    ["PATCH", "/festivals/x"],
    ["POST", "/markets"],
    ["POST", "/markets/m/open"],
    ["POST", "/markets/m/close"],
    ["GET", "/state/tg%3Achannel"],
    ["PUT", "/state/scout%3Ax"],
    ["POST", "/media"],
    ["GET", "/learn-videos"],
  ])("agents may: %s %s", (m, p) => expect(adminOnly(m, p)).toBe(false));
});
