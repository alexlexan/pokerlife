// web/src/features/quest-marks/lib/account.ts — which account a queue belongs to (pure): `<provider>:<sub>` read from the
// API token's payload (the session has no user id). Not verified here — it only names the localStorage queue.
export const tokenAccount = (token: string | undefined): string | null => {
  const part = token?.split(".")[1];
  if (!part) return null;
  try {
    const bin = atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="));
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))); // names are UTF-8
    const { sub, provider } = JSON.parse(json) as { sub?: unknown; provider?: unknown };
    return typeof sub === "string" && sub ? `${typeof provider === "string" ? provider : "user"}:${sub}` : null;
  } catch {
    return null;
  }
};
