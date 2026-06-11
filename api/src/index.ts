import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";

import playersRouter from "./routes/players";
import postsRouter from "./routes/posts";
import eventsRouter from "./routes/events";
import streamsRouter from "./routes/streams";
import syncRouter from "./routes/sync";
import storiesRouter from "./routes/stories";
import configRouter from "./routes/config";

const app = express();
const PORT = process.env.PORT ?? 4000;

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:3000" }));
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/players", playersRouter);
app.use("/posts", postsRouter);
app.use("/events", eventsRouter);
app.use("/streams", streamsRouter);
app.use("/posts/sync", syncRouter);
app.use("/stories", storiesRouter);
app.use("/config", configRouter);

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});
