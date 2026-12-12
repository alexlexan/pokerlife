import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { SignJWT } from "jose";
import { apiBase } from "./api-url";
import { telegramAuthorize, visitorIp } from "./telegram-auth";

const API_TOKEN_TTL = "1h";

/** How the session signed in; the API keys users by `sub` within it (User.googleId / User.telegramId). */
export type AuthProvider = "google" | "telegram";

type ApiClaims = {
  sub: string;
  provider: AuthProvider;
  email?: string | null;
  name?: string | null;
  picture?: string | null;
  username?: string | null;
};

/**
 * Token the browser sends to the Express API (`Authorization: Bearer …`).
 * A plain HS256 JWT signed with API_JWT_SECRET (fallback NEXTAUTH_SECRET) — the API verifies it with
 * `jsonwebtoken` (secret, iss, aud; see api/src/lib/apiToken.ts) and upserts the user by `sub` (Google or Telegram
 * id, by `provider`). Auth.js' own session cookie is an encrypted JWE, which the API cannot read, so it must not be
 * forwarded.
 */
async function signApiToken(claims: ApiClaims) {
  return new SignJWT({
    provider: claims.provider,
    email: claims.email,
    name: claims.name,
    picture: claims.picture,
    username: claims.username ?? undefined,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuer("pokerlife-web")
    .setAudience("pokerlife-api")
    .setIssuedAt()
    .setExpirationTime(API_TOKEN_TTL)
    .sign(new TextEncoder().encode(process.env.API_JWT_SECRET || process.env.NEXTAUTH_SECRET!));
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    // Telegram Login Widget (sign-in page): the API checks the signed data — only it holds the bot token.
    Credentials({
      id: "telegram",
      name: "Telegram",
      credentials: {},
      authorize: (credentials, request) =>
        telegramAuthorize(credentials as Record<string, unknown>, visitorIp(request.headers), apiBase(true)),
    }),
  ],
  pages: { signIn: "/sign-in" },
  session: { strategy: "jwt" },
  callbacks: {
    jwt({ token, user, account }) {
      if (account?.provider === "google" && account.providerAccountId) {
        // Google's stable account id — the API keys users by it (User.googleId).
        token.id = account.providerAccountId;
        token.provider = "google";
        token.username = null;
      } else if (account?.provider === "telegram" && user?.id) {
        token.id = user.id; // the Telegram user id (User.telegramId)
        token.provider = "telegram";
        token.username = user.username ?? null;
        token.email = null;
      } else if (user?.id && !token.id) token.id = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token.id) {
        // tokens issued before the Telegram sign-in have no provider: they are Google
        const provider: AuthProvider = token.provider === "telegram" ? "telegram" : "google";
        session.user.id = token.id as string;
        session.user.provider = provider;
        session.accessToken = await signApiToken({
          sub: token.id as string,
          provider,
          email: token.email,
          name: token.name,
          picture: token.picture,
          username: (token.username as string | null | undefined) ?? null,
        });
      }
      return session;
    },
  },
});
