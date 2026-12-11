import "next-auth";

declare module "next-auth" {
  interface Session {
    /** Bearer token for the Express API, minted in the session callback (lib/auth.ts). */
    accessToken?: string;
  }
}
