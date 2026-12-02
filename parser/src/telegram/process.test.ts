// parser/src/telegram/process.test.ts
import { describe, it, expect, vi } from "vitest";
import { processChannelMessages, MAX_MEDIA_RETRIES } from "./process";
import type { TgMessage } from "./channel";

const msg = (id: number, extra: Partial<TgMessage> = {}): TgMessage => ({
  id: String(id), lastId: id, channelId: "c1", text: `t${id}`, mediaUrls: [], date: new Date(0), isVideoNote: false, ...extra,
});

function deps() {
  const saved: number[] = [];
  return {
    saved,
    createPost: vi.fn(async () => {}),
    handleStory: vi.fn(async () => {}),
    savePosition: vi.fn(async (n: number) => { saved.push(n); }),
    failures: new Map<string, number>(),
  };
}

describe("processChannelMessages", () => {
  it("creates posts oldest first and saves the position after each (album: its lastId)", async () => {
    const d = deps();
    const res = await processChannelMessages("chan", [msg(5), msg(6, { lastId: 8 })], 4, d);
    expect(d.createPost.mock.calls.map((c) => (c as unknown[])[0])).toEqual([msg(5), msg(6, { lastId: 8 })]);
    expect(d.saved).toEqual([5, 8]);
    expect(res).toEqual({ lastId: 8, stoppedAt: null, review: [] });
  });

  it("a media download failure stops the channel there: no post, the position stays before it", async () => {
    const d = deps();
    const res = await processChannelMessages("chan", [msg(5), msg(6, { mediaFailed: "timeout" }), msg(7)], 4, d);
    expect(d.createPost).toHaveBeenCalledTimes(1);
    expect(d.saved).toEqual([5]);
    expect(res.stoppedAt).toBe("6");
    expect(d.failures.get("chan:6")).toBe(1);
  });

  it(`after ${MAX_MEDIA_RETRIES} failed polls the post is created in review (media is not silently dropped) and the channel moves on`, async () => {
    const d = deps();
    const failing = msg(6, { mediaFailed: "timeout" });
    for (let i = 1; i < MAX_MEDIA_RETRIES; i++) {
      const r = await processChannelMessages("chan", [failing, msg(7)], 5, d);
      expect(r.stoppedAt).toBe("6");
    }
    expect(d.createPost).not.toHaveBeenCalled();
    const res = await processChannelMessages("chan", [failing, msg(7)], 5, d);
    expect(d.createPost).toHaveBeenNthCalledWith(1, failing, expect.stringContaining("timeout"));
    expect(d.createPost).toHaveBeenNthCalledWith(2, msg(7), undefined);
    expect(d.saved).toEqual([6, 7]);
    expect(res).toEqual({ lastId: 7, stoppedAt: null, review: ["6"] });
    expect(d.failures.has("chan:6")).toBe(false);
  });

  it("a video note whose download failed is retried the same way, then skipped (stories have no review card)", async () => {
    const d = deps();
    const vn = msg(6, { isVideoNote: true, mediaFailed: "boom" });
    for (let i = 1; i < MAX_MEDIA_RETRIES; i++) await processChannelMessages("chan", [vn], 5, d);
    expect(d.saved).toEqual([]);
    await processChannelMessages("chan", [vn], 5, d);
    expect(d.handleStory).not.toHaveBeenCalled();
    expect(d.saved).toEqual([6]);
  });

  it("a failing createPost stops the channel without saving the position", async () => {
    const d = deps();
    d.createPost.mockRejectedValueOnce(new Error("notion down"));
    await expect(processChannelMessages("chan", [msg(5), msg(6)], 4, d)).rejects.toThrow("notion down");
    expect(d.saved).toEqual([]);
  });

  it("never moves the position backwards", async () => {
    const d = deps();
    await processChannelMessages("chan", [msg(3)], 10, d);
    expect(d.saved).toEqual([]);
  });
});
