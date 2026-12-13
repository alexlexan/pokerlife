// api/src/routes/achievements.ts — GET /achievements: the public catalog (no auth; same for everyone, secrets hidden).
import { Router } from "express";
import { catalogDto } from "../lib/achievements/dto";

const router = Router();
const BODY = catalogDto();

router.get("/", (_req, res) => {
  res.set("Cache-Control", "public, max-age=300");
  res.json(BODY);
});

export default router;
