"use client";

import { useCallback, useMemo } from "react";
import { createLocalStore } from "@/lib/local-store";
import { mergeSeen } from "@/lib/stories";

const store = createLocalStore<string[]>("pl:seen-stories", []);

export function useSeenStories() {
  const ids = store.useValue();
  const seen = useMemo(() => new Set(ids), [ids]);
  const markSeen = useCallback((id: string) => {
    const prev = store.read();
    if (!prev.includes(id)) store.write(mergeSeen(prev, [id]));
  }, []);
  return { seen, markSeen };
}
