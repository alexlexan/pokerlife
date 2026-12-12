import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

/**
 * Pool settings (pg's defaults wait forever and have no statement limit):
 * - max: the prod DB allows 22 connections (ops/DEPLOY.md); during a rolling deploy the old and the new api run
 *   side by side, plus `migrate deploy` — 8 each leaves room. DB_POOL_MAX overrides.
 * - connectionTimeoutMillis: a full pool or a stalled DB fails the request after 5 s instead of hanging it.
 * - statement_timeout: one runaway query cannot hold a connection; the longest transaction (market settlement,
 *   60 s) is many short statements, each far under 30 s.
 * - idle_in_transaction_session_timeout: a transaction left open by a crashed request releases its locks.
 */
export function poolConfig(env: NodeJS.ProcessEnv = process.env) {
  return {
    connectionString: env.DATABASE_URL,
    max: Number(env.DB_POOL_MAX) || 8,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: 30_000,
    idle_in_transaction_session_timeout: 60_000,
  };
}

export const pool = new Pool(poolConfig());

// an idle client's error (DB restart, network drop) is logged; pg then drops that client and the pool reconnects
const adapter = new PrismaPg(pool, { onPoolError: (err) => console.error("[db] pool error:", err.message) });

export const prisma = new PrismaClient({ adapter });
