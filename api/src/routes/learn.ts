// api/src/routes/learn.ts — public learn data: GET /learn/quiz (10 random deals with answers).
import { Router } from "express";
import { pickQuiz } from "../lib/learn/quiz";

const router = Router();
router.get("/quiz", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ game: "holdem", deals: pickQuiz() });
});
export default router;
