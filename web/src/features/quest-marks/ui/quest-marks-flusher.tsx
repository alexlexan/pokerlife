"use client";
// Mounted once in the locale layout: sends queued quest marks (see use-quest-flusher.ts). Renders nothing.
import { useQuestFlusher } from "../model/use-quest-flusher";

export const QuestMarksFlusher = () => {
  useQuestFlusher();
  return null;
};
