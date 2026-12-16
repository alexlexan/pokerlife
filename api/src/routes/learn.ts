// api/src/routes/learn.ts — public learn data: GET /learn/quiz?game= (10 random deals of one game with answers;
// no game → hold'em).
import { Router } from "express";
import { pickQuiz } from "../lib/learn/quiz";
import { quizGameSchema } from "../contracts/learn";
import { sendError } from "../lib/httpError";

const router = Router();
router.get("/quiz", (req, res) => {
  const parsed = quizGameSchema.safeParse(req.query.game ?? "holdem");
  if (!parsed.success) {
    sendError(res, 400, "invalid_game", "game: holdem | omaha | short-deck | razz | stud | omaha-hi-lo");
    return;
  }
  res.set("Cache-Control", "no-store");
  res.json({ game: parsed.data, deals: pickQuiz(Math.random, parsed.data) });
});
export default router;
