"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { track } from "@/shared/lib/analytics";
import { takeLoginMethod } from "@/shared/lib/analytics/login-method";

/** Mounted once in the layout: after a sign-in started on /sign-in, sends GA4 `login` once. */
export const LoginTracker = () => {
  const { status } = useSession();
  useEffect(() => {
    if (status !== "authenticated") return;
    const method = takeLoginMethod();
    if (method) track("login", { method });
  }, [status]);
  return null;
};
