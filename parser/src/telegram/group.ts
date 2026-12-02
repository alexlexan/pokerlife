// parser/src/telegram/group.ts

export interface Album<M> {
  /** Smallest member id: the album's identity (Notion TgMessageId). */
  id: number;
  /** Largest member id: the channel position to save, so the next poll does not re-fetch the album's tail. */
  lastId: number;
  /** Members sorted by id ascending. */
  messages: M[];
}

/** Splits channel messages into albums (same groupedId) and single messages. Pure: no I/O. */
export function groupAlbums<M extends { id: number; groupedId?: unknown }>(messages: M[]): { albums: Album<M>[]; singles: M[] } {
  const grouped = new Map<string, M[]>();
  const singles: M[] = [];
  for (const msg of messages) {
    const gid = msg.groupedId;
    if (gid !== undefined && gid !== null && String(gid) !== "0") {
      const key = String(gid);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(msg);
    } else {
      singles.push(msg);
    }
  }
  const albums = [...grouped.values()].map((list) => {
    const sorted = [...list].sort((a, b) => a.id - b.id);
    return { id: sorted[0].id, lastId: sorted[sorted.length - 1].id, messages: sorted };
  });
  return { albums, singles };
}
