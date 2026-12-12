"use client";

import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { ReferrerClaim } from "@/types/api";
import { REF_COOKIE, readRefCookie } from "../lib/ref-cookie";

/** Mounted once in the layout: after sign-in, sends the /r/<code> cookie to the API once and drops it. */
export const ReferralClaim = () => {
  const { status } = useSession();
  const token = useAccessToken();
  const sent = useRef(false);
  useEffect(() => {
    if (status !== "authenticated" || !token || sent.current) return;
    const code = readRefCookie(document.cookie);
    if (!code) return;
    sent.current = true;
    const drop = () => {
      document.cookie = `${REF_COOKIE}=; Max-Age=0; path=/`;
    };
    apiFetchWithError<ReferrerClaim>("/me/referrer", token, { method: "POST", body: JSON.stringify({ code }) }).then(drop, drop);
  }, [status, token]);
  return null;
};
