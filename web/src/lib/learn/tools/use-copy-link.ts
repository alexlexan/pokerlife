// web/src/lib/learn/tools/use-copy-link.ts — «Скопировать ссылку» of a calculator: copies this page's URL with
// `query` (the calculator's own params only, no utm) and shows «Скопировано» for 2 s.
"use client";
import { useEffect, useRef, useState } from "react";
import { track } from "@/shared/lib/analytics";

export function useCopyLink(query: string) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}${query ? `?${query}` : ""}`);
      setCopied(true);
      track("share", { method: "copy_link", content_type: "calculator", item_id: location.pathname });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard denied: nothing to report, the URL is in the address bar
    }
  };
  return { copied, copy };
}
