import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { encode } from "next-auth/jwt";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  session: { strategy: "jwt" },
  callbacks: {
    jwt({ token, user }) {
      if (user) token.id = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token.id) session.user.id = token.id as string;
      // Encode the JWT so the client can send it to the API
      const secret = process.env.NEXTAUTH_SECRET!;
      (session as any).accessToken = await encode({
        token,
        secret,
        salt: "authjs.session-token",
      } as Parameters<typeof encode>[0]);
      return session;
    },
  },
});
