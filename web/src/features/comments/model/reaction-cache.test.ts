import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import type { Comment, CommentReaction } from "@/types/api";
import { commentsQueryKey, type CommentPages } from "../api/use-comments";
import { putReaction, restoreReactions, writeReactions } from "./reaction-cache";

const heart = (count: number, mine: boolean): CommentReaction => ({ emoji: "❤️", count, mine });
const comment = (id: string, reactions: CommentReaction[]): Comment => ({
  id, text: "t", createdAt: "2026-12-13T10:00:00.000Z", isAuthor: false, isMine: false,
  user: { id: "u9", name: "Vika", image: null, look: { frame: null, nick: null, badge: null } }, reactions,
});
const pages = (...items: Comment[]): CommentPages => ({ pages: [{ items, nextCursor: null, total: items.length }], pageParams: [undefined] });
const reactionsOf = (qc: QueryClient, signedIn: boolean, id: string) =>
  qc.getQueryData<CommentPages>(commentsQueryKey("p1", signedIn))?.pages[0].items.find((c) => c.id === id)?.reactions;

describe("comment reactions in the cache", () => {
  it("writes only the signed-in query: the guest one keeps counts without «mine»", () => {
    const qc = new QueryClient();
    qc.setQueryData(commentsQueryKey("p1", true), pages(comment("c1", [heart(2, false)])));
    qc.setQueryData(commentsQueryKey("p1", false), pages(comment("c1", [heart(2, false)])));
    putReaction(qc, "p1", "c1", "❤️", true);
    expect(reactionsOf(qc, true, "c1")).toEqual([heart(3, true)]);
    expect(reactionsOf(qc, false, "c1")).toEqual([heart(2, false)]);
    writeReactions(qc, "p1", "c1", [heart(5, true)]);
    expect(reactionsOf(qc, true, "c1")).toEqual([heart(5, true)]);
    expect(reactionsOf(qc, false, "c1")).toEqual([heart(2, false)]);
  });

  it("returns the comment's reactions before the change (undefined when it is not cached)", () => {
    const qc = new QueryClient();
    expect(putReaction(qc, "p1", "c1", "❤️", true)).toBeUndefined();
    qc.setQueryData(commentsQueryKey("p1", true), pages(comment("c1", [heart(2, false)])));
    expect(putReaction(qc, "p1", "c1", "❤️", true)).toEqual([heart(2, false)]);
  });

  it("a rollback restores only this comment: other comments' newer state stays", () => {
    const qc = new QueryClient();
    qc.setQueryData(commentsQueryKey("p1", true), pages(comment("c1", [heart(2, false)]), comment("c2", [])));
    const previous = putReaction(qc, "p1", "c1", "❤️", true);
    putReaction(qc, "p1", "c2", "❤️", true); // another like lands meanwhile
    restoreReactions(qc, "p1", "c1", previous);
    expect(reactionsOf(qc, true, "c1")).toEqual([heart(2, false)]);
    expect(reactionsOf(qc, true, "c2")).toEqual([heart(1, true)]);
  });

  it("a rollback with nothing saved writes nothing", () => {
    const qc = new QueryClient();
    qc.setQueryData(commentsQueryKey("p1", true), pages(comment("c1", [heart(3, true)])));
    restoreReactions(qc, "p1", "c1", undefined);
    expect(reactionsOf(qc, true, "c1")).toEqual([heart(3, true)]);
  });
});
