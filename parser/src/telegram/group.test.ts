// parser/src/telegram/group.test.ts
import { describe, it, expect } from "vitest";
import { groupAlbums } from "./group";

const m = (id: number, groupedId?: number) => ({ id, ...(groupedId ? { groupedId } : {}) });

describe("groupAlbums", () => {
  it("merges album members, sorted by id; id = smallest, lastId = largest", () => {
    const { albums, singles } = groupAlbums([m(12, 7), m(10), m(11, 7), m(13, 7), m(14)]);
    expect(albums).toHaveLength(1);
    expect(albums[0].messages.map((x) => x.id)).toEqual([11, 12, 13]);
    expect(albums[0].id).toBe(11);
    expect(albums[0].lastId).toBe(13);
    expect(singles.map((x) => x.id)).toEqual([10, 14]);
  });

  it("keeps separate albums apart", () => {
    const { albums } = groupAlbums([m(3, 1), m(2, 1), m(5, 2), m(6, 2)]);
    expect(albums.map((a) => [a.id, a.lastId])).toEqual([[2, 3], [5, 6]]);
  });

  it("treats a bigint groupedId like a number key", () => {
    const { albums } = groupAlbums([{ id: 1, groupedId: BigInt(9) }, { id: 2, groupedId: BigInt(9) }]);
    expect(albums).toHaveLength(1);
  });
});
