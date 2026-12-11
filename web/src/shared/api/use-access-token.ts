"use client";

import { useSession } from "next-auth/react";

/** API bearer token minted by NextAuth (see lib/auth.ts); undefined for a guest or while the session loads. */
export const useAccessToken = (): string | undefined => useSession().data?.accessToken;
