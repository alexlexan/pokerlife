import "next-auth";

declare module "next-auth" {
  interface Session {
    /** Bearer token for the Express API, minted in the session callback (lib/auth.ts). */
    accessToken?: string;
    user: {
      /** How this session signed in (lib/auth.ts); unlinking that account is refused (current_login). */
      provider?: "google" | "telegram";
    } & DefaultSession["user"];
  }
  interface User {
    /** Telegram @username without @ (Telegram sign-in only). */
    username?: string | null;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
    provider?: "google" | "telegram";
    username?: string | null;
  }
}
