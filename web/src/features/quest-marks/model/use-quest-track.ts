"use client";
// Tracks this page's targets for the quests I took: visible time (dwell.ts) and, for reading, the end of the text seen
// (a sentinel). A target done is queued once per page view (the queue dedupes per day, the server forever). The state
// (track.ts) lives in a ref: a change of my quests restarts the timer but keeps the time; new targets reset it.
// Guests and users without that quest taken send nothing.
import { useCallback, useEffect, useRef } from "react";
import { useMyQuests } from "@/entities/achievement";
import { useAccessToken } from "@/shared/api";
import { useSentinel } from "@/shared/lib";
import { tokenAccount } from "../lib/account";
import { activeTargets, takenDwell, type QuestTarget } from "../lib/targets";
import { TICK_MS } from "./dwell";
import { addMark } from "./store";
import { targetIds, trackFor, trackTick, type Track } from "./track";

export const useQuestTrack = (targets: QuestTarget[]) => {
  const account = tokenAccount(useAccessToken());
  const { data } = useMyQuests();
  // a string (key:dwell), so a refetch with the same quests doesn't restart the timers
  const takenKeys = (data?.taken ?? []).map((q) => `${q.key}:${q.dwellSec}`).sort().join(",");
  const ids = targetIds(targets);
  const list = useRef(targets);
  const idsRef = useRef(ids);
  const track = useRef<Track | null>(null);
  /** the target ids whose end of text was seen (the sentinel remounts per ids, so a new post must be scrolled again) */
  const seenFor = useRef<string | null>(null);
  useEffect(() => {
    list.current = targets; // the latest targets for the interval, without restarting it
    idsRef.current = ids;
  });
  const sentinelRef = useSentinel(
    useCallback(() => {
      seenFor.current = idsRef.current;
    }, []),
    "0px",
  );

  useEffect(() => {
    if (!account || !takenKeys) return;
    const taken = takenDwell(takenKeys.split(",").map((s) => {
      const [key, sec] = s.split(":");
      return { key, dwellSec: Number(sec) };
    }));
    const timer = setInterval(() => {
      const now = Date.now();
      const t = (track.current = trackFor(track.current, ids));
      const visible = document.visibilityState === "visible";
      for (const x of trackTick(t, activeTargets(list.current, taken, now), now, visible, seenFor.current === ids)) {
        addMark(account, { key: x.key, ref: x.ref, ...(x.id ? { id: x.id } : {}) });
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [account, takenKeys, ids]);

  return { sentinelRef: targets.some((t) => t.sentinel) ? sentinelRef : undefined, ids };
};
