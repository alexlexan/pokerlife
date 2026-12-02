import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { SignJWT } from "jose";

const API_TOKEN_TTL = "1h";

/**
 * Token the browser sends to the Express API (`Authorization: Bearer …`).
 * A plain HS256 JWT signed with API_JWT_SECRET (fallback NEXTAUTH_SECRET) — the API verifies it with
 * `jsonwebtoken` (secret, iss, aud; see api/src/lib/apiToken.ts) and upserts the user by Google id (`sub`).
 * Auth.js' own session cookie is an encrypted JWE, which the API cannot read, so it must not be forwarded.
 */
async function signApiToken(claims: { sub: string; email?: string | null; name?: string | null; picture?: string | null }) {
  return new SignJWT({ email: claims.email, name: claims.name, picture: claims.picture })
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
  ],
  session: { strategy: "jwt" },
  callbacks: {
    jwt({ token, user, account }) {
      // Google's stable account id — the API keys users by it (User.googleId).
      if (account?.provider === "google" && account.providerAccountId) token.id = account.providerAccountId;
      else if (user?.id && !token.id) token.id = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token.id) session.user.id = token.id as string;
      if (token.id) {
        (session as typeof session & { accessToken?: string }).accessToken = await signApiToken({
          sub: token.id as string,
          email: token.email,
          name: token.name,
          picture: token.picture,
        });
      }
      return session;
    },
  },
});
