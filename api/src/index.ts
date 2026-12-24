import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";

import playersRouter from "./routes/players";
import postsRouter from "./routes/posts";
import eventsRouter from "./routes/events";
import festivalsRouter from "./routes/festivals";
import streamsRouter from "./routes/streams";
import agentRouter from "./routes/agent";
import storiesRouter from "./routes/stories";
import subscriptionsRouter from "./routes/subscriptions";
import { commentsRouter, moderationRouter, postCommentsRouter } from "./routes/comments";
import configRouter from "./routes/config";
import feedbackRouter from "./routes/feedback";
import statsRouter from "./routes/stats";
import marketsRouter from "./routes/markets";
import pointsRouter from "./routes/points";
import shopRouter from "./routes/shop";
import achievementsRouter from "./routes/achievements";
import learnRouter from "./routes/learn";
import meRouter from "./routes/me";
import notificationsRouter from "./routes/notifications";
import authRouter from "./routes/auth";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { requestLog } from "./middleware/requestLog";
import { warnIfNoAdminSecret } from "./middleware/agentSecret";
import { startStreamsCron, stopStreamsCron } from "./jobs/streams-cron";
import { startNotifyCron, stopNotifyCron } from "./jobs/notify-cron";
import { startAchievementsCron, stopAchievementsCron } from "./jobs/achievements-cron";
import { startTgNewsCron, stopTgNewsCron } from "./jobs/tg-news-cron";
import { gracefulShutdown, SHUTDOWN_TIMEOUT_MS } from "./lib/shutdown";
import { prisma, pool } from "./lib/prisma";
import { apiJwtSecret, warnIfWeakApiJwtSecret } from "./lib/apiToken";

// Validate required env vars at startup
const REQUIRED_ENV = ["DATABASE_URL", "SYNC_SECRET", "AGENT_SECRET"];
for (const key of REQUIRED_ENV) {
  if (!process.env[key]) {
    console.error(`Missing required env var: ${key}`);
    process.exit(1);
  }
}
// Web → API bearer token secret: API_JWT_SECRET, or NEXTAUTH_SECRET as a fallback (warns once).
if (!apiJwtSecret()) {
  console.error("Missing required env var: API_JWT_SECRET (or NEXTAUTH_SECRET)");
  process.exit(1);
}
warnIfWeakApiJwtSecret();
warnIfNoAdminSecret();

const app = express();
const PORT = process.env.PORT ?? 4000;

// Security headers of the API come from helmet only, HSTS included: on granite.so there is no nginx in front,
// the platform only terminates TLS. Browsers ignore HSTS over plain http, so local dev is unaffected.
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:3000" }));
// Before the body parser: a 400 (bad JSON) or 413 (too large) from it is still logged with a request id.
app.use(requestLog);
// Same cap as nginx `client_max_body_size 1m` on /agent/ (1mb = 1m = 1 MiB).
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => res.json({ ok: true }));
/** Readiness: the API can reach the DB (docker healthcheck). /health stays a pure liveness check. */
app.get("/health/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, db: true });
  } catch {
    res.status(503).json({ ok: false, db: false });
  }
});

app.use("/players", playersRouter);
app.use("/posts", postsRouter);
app.use("/posts", postCommentsRouter);
app.use("/comments", commentsRouter);
app.use("/moderation", moderationRouter);
app.use("/events", eventsRouter);
app.use("/festivals", festivalsRouter);
app.use("/streams", streamsRouter);
app.use("/agent", agentRouter);
app.use("/stories", storiesRouter);
app.use("/subscriptions", subscriptionsRouter);
app.use("/config", configRouter);
app.use("/feedback", feedbackRouter);
app.use("/stats", statsRouter);
app.use("/markets", marketsRouter);
app.use("/points", pointsRouter);
app.use("/shop", shopRouter);
app.use("/achievements", achievementsRouter);
app.use("/learn", learnRouter);
app.use("/me", meRouter);
app.use("/notifications", notificationsRouter);
app.use("/auth", authRouter);

app.use(notFoundHandler);
app.use(errorHandler);

const server = app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
  startStreamsCron();
  startNotifyCron();
  startAchievementsCron();
  startTgNewsCron();
});

// Graceful shutdown: stop taking requests and the crons (streams, notifications, achievements, Telegram news), wait for in-flight work (≤ 8 s, inside Docker's 10 s grace), then close the DB.
let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal}: shutting down gracefully...`);
  const { timedOut } = await gracefulShutdown({
    closeServer: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
        server.closeIdleConnections(); // keep-alive sockets with no request would hold close() open
      }),
    stopJobs: async () => {
      await Promise.all([stopStreamsCron(), stopNotifyCron(), stopAchievementsCron(), stopTgNewsCron()]);
    },
    disconnect: async () => {
      await prisma.$disconnect();
      await pool.end();
    },
    onTimeout: () => server.closeAllConnections(),
    timeoutMs: SHUTDOWN_TIMEOUT_MS,
  });
  process.exit(timedOut ? 1 : 0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
