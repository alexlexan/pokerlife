import { describe, expect, it } from "vitest";
import { poolConfig } from "./prisma";

describe("poolConfig", () => {
  it("bounded pool, fail-fast connect, statement and idle-transaction limits", () => {
    expect(poolConfig({ DATABASE_URL: "postgres://x" } as NodeJS.ProcessEnv)).toMatchObject({
      max: 8, connectionTimeoutMillis: 5000, statement_timeout: 30000, idle_in_transaction_session_timeout: 60000,
    });
    expect(poolConfig({ DB_POOL_MAX: "4" } as NodeJS.ProcessEnv).max).toBe(4);
  });
});
