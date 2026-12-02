// parser/src/telegram/info.test.ts
import { describe, it, expect, vi } from "vitest";
import { Api } from "teleproto";
import { channelInfo, normalizeUsername } from "./info";

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

function fakeClient(over: Partial<{ entity: unknown; full: unknown; messages: unknown[]; photo: unknown; getEntityError: Error }> = {}) {
  const entity = "entity" in over ? over.entity : {
    className: "Channel", title: "Sad Sky", broadcast: true, participantsCount: undefined,
    photo: { className: "ChatPhoto", photoId: { toString: () => "5550001" } },
  };
  return {
    getEntity: vi.fn(async () => { if (over.getEntityError) throw over.getEntityError; return entity; }),
    invoke: vi.fn(async () => over.full ?? { fullChat: { about: "Покер и жизнь", participantsCount: 1234 } }),
    getMessages: vi.fn(async () => over.messages ?? [{ id: 4321 }]),
    downloadProfilePhoto: vi.fn(async () => ("photo" in over ? over.photo : JPEG) as Buffer | undefined),
  };
}

describe("normalizeUsername", () => {
  it("strips @, t.me links and lowercases", () => {
    expect(normalizeUsername("@SadSky11")).toBe("sadsky11");
    expect(normalizeUsername("https://t.me/s/SadSky11")).toBe("sadsky11");
    expect(normalizeUsername("t.me/sadsky11/123")).toBe("sadsky11");
  });
  it("rejects what is not a username", () => {
    expect(() => normalizeUsername("ab")).toThrow(/not a Telegram channel username/);
    expect(() => normalizeUsername("bad name")).toThrow(/not a Telegram channel username/);
  });
});

describe("channelInfo", () => {
  it("returns title, about, subscribers and the last message id", async () => {
    const client = fakeClient();
    const info = await channelInfo(client, "@SadSky11");
    expect(info).toEqual({ username: "sadsky11", title: "Sad Sky", about: "Покер и жизнь", subscribers: 1234, lastMessageId: 4321, broadcast: true });
    expect(client.getEntity).toHaveBeenCalledWith("sadsky11");
    expect(client.invoke.mock.calls[0][0]).toBeInstanceOf(Api.channels.GetFullChannel);
    expect(client.getMessages).toHaveBeenCalledWith(expect.anything(), { limit: 1 });
    expect(client.downloadProfilePhoto).not.toHaveBeenCalled();
  });

  it("an empty channel has no last message id; missing count/about are null/empty", async () => {
    const info = await channelInfo(fakeClient({ messages: [], full: { fullChat: {} } }), "emptychan");
    expect(info.lastMessageId).toBeNull();
    expect(info.subscribers).toBeNull();
    expect(info.about).toBe("");
  });

  it("--avatar uploads the profile photo and returns the CDN url", async () => {
    const upload = vi.fn(async (_b: Buffer, key: string) => `https://cdn/${key}`);
    const info = await channelInfo(fakeClient(), "sadsky11", { avatar: true, upload });
    expect(upload).toHaveBeenCalledWith(JPEG, "assets/avatars/tg/sadsky11-5550001.jpg", "image/jpeg");
    expect(info.avatarUrl).toBe("https://cdn/assets/avatars/tg/sadsky11-5550001.jpg");
  });

  it("no photo → avatarUrl null, nothing uploaded", async () => {
    const upload = vi.fn();
    const client = fakeClient({ entity: { className: "Channel", title: "X", broadcast: true, photo: { className: "ChatPhotoEmpty" } } });
    const info = await channelInfo(client, "nophoto", { avatar: true, upload });
    expect(info.avatarUrl).toBeNull();
    expect(upload).not.toHaveBeenCalled();
    expect(client.downloadProfilePhoto).not.toHaveBeenCalled();
  });

  it("an empty download → avatarUrl null", async () => {
    const upload = vi.fn();
    const info = await channelInfo(fakeClient({ photo: undefined }), "sadsky11", { avatar: true, upload });
    expect(info.avatarUrl).toBeNull();
    expect(upload).not.toHaveBeenCalled();
  });

  it("not found → clear error", async () => {
    const err = Object.assign(new Error("RPCError"), { errorMessage: "USERNAME_NOT_OCCUPIED" });
    await expect(channelInfo(fakeClient({ getEntityError: err }), "ghostchan")).rejects.toThrow(/@ghostchan not found \(USERNAME_NOT_OCCUPIED\)/);
  });

  it("a user is not a channel", async () => {
    await expect(channelInfo(fakeClient({ entity: { className: "User" } }), "someuser")).rejects.toThrow(/@someuser is not a channel \(it is a User\)/);
  });
});
