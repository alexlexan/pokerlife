// api/src/routes/agent/names.ts — the name dictionary (`NR names find|add|list`): Latin spellings of people our RU
// texts mention in Cyrillic only. Lookup also covers the players base (nameRu/aliases), so one call resolves everyone.
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { sendError } from "../../lib/httpError";
import { MAX_FIND, entriesFrom, findName, mergeDecision, parseNameBody } from "../../lib/names";

const router = Router();

const ROW_SELECT = {
  ru: true, aliases: true, en: true, kind: true, source: true, confidence: true, hendonmobId: true,
  player: { select: { slug: true } }, updatedAt: true,
} as const;

type Row = { ru: string; aliases: string[]; en: string; kind: string; source: string; confidence: string; hendonmobId: string | null; player: { slug: string } | null; updatedAt: Date };
const dto = ({ player, kind, confidence, ...r }: Row) => ({
  ...r, kind: kind.toLowerCase(), confidence: confidence.toLowerCase(), playerSlug: player?.slug ?? null,
});

// GET /agent/names/find?q=<name>&q=<name>… — each name → Latin spelling + where it comes from (players | names)
router.get("/names/find", asyncHandler(async (req, res) => {
  const raw = req.query.q;
  const queries = (Array.isArray(raw) ? raw : raw === undefined ? [] : [raw]).filter((q): q is string => typeof q === "string" && !!q.trim());
  if (!queries.length || queries.length > MAX_FIND) {
    sendError(res, 400, "invalid_query", `pass 1–${MAX_FIND} names as ?q=<name>&q=<name>`);
    return;
  }
  const [players, names] = await Promise.all([
    prisma.player.findMany({ select: { slug: true, nameEn: true, nameRu: true, aliases: true, hendonmobId: true } }),
    prisma.personName.findMany({ select: ROW_SELECT }),
  ]);
  const entries = entriesFrom(players, names);
  res.json(queries.map((q) => findName(q.trim(), entries)));
}));

// GET /agent/names[?unverified=true] — the dictionary. --unverified: transliterated entries (newest 100) to upgrade when a
// real spelling is found, each with `usedIn` — published posts whose EN title/text carry that spelling (to fix after it).
const UNVERIFIED_MAX = 100;
router.get("/names", asyncHandler(async (req, res) => {
  const unverified = req.query.unverified === "true";
  const rows = await prisma.personName.findMany({
    where: unverified ? { confidence: "TRANSLITERATED" } : {},
    orderBy: [{ confidence: "asc" }, { updatedAt: "desc" }],
    ...(unverified ? { take: UNVERIFIED_MAX } : {}),
    select: ROW_SELECT,
  });
  if (!unverified) {
    res.json(rows.map(dto));
    return;
  }
  res.json(await Promise.all(rows.map(async (r) => {
    const posts = await prisma.post.findMany({
      where: { published: true, OR: [{ textEn: { contains: r.en, mode: "insensitive" } }, { titleEn: { contains: r.en, mode: "insensitive" } }] },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { slug: true },
    });
    return { ...dto(r), usedIn: posts.map((p) => p.slug) };
  })));
}));

// POST /agent/names {ru, en, kind, source, confidence, aliases?, hendonmobId?, playerSlug?, replace?} — upsert by the
// normalized Cyrillic form. Verified is never downgraded to transliterated; a different verified spelling needs replace.
router.post("/names", asyncHandler(async (req, res) => {
  const b = parseNameBody(req.body ?? {});
  if ("error" in b) {
    sendError(res, 400, "invalid_body", b.error);
    return;
  }
  let playerId: string | null | undefined;
  if (b.playerSlug !== undefined) {
    if (b.playerSlug === null) playerId = null;
    else {
      const p = await prisma.player.findUnique({ where: { slug: b.playerSlug }, select: { id: true } });
      if (!p) {
        sendError(res, 400, "invalid_body", `unknown player: ${b.playerSlug}`);
        return;
      }
      playerId = p.id;
    }
  }
  const existing = await prisma.personName.findUnique({ where: { ruKey: b.ruKey }, select: { id: true, en: true, confidence: true, aliases: true } });
  const links = {
    ...(playerId !== undefined ? { playerId } : {}),
    ...(b.hendonmobId !== undefined ? { hendonmobId: b.hendonmobId } : {}),
  };
  if (!existing) {
    await prisma.personName.create({
      data: { ru: b.ru, ruKey: b.ruKey, aliases: b.aliases, en: b.en, kind: b.kind, source: b.source, confidence: b.confidence, ...links },
    });
    res.status(201).json({ ru: b.ru, en: b.en, confidence: b.confidence.toLowerCase(), created: true });
    return;
  }
  const decision = mergeDecision(existing, b);
  if (decision === "keep") {
    res.json({ ru: b.ru, en: existing.en, confidence: "verified", kept: true, note: "a verified spelling is already stored; use it" });
    return;
  }
  if (decision === "conflict") {
    sendError(res, 409, "conflict", `«${b.ru}» is already verified as "${existing.en}"; check the sources and pass "replace": true only if "${b.en}" is the right spelling`);
    return;
  }
  const aliases = [...new Set([...existing.aliases, ...b.aliases])];
  await prisma.personName.update({
    where: { id: existing.id },
    data: { ru: b.ru, aliases, en: b.en, kind: b.kind, source: b.source, confidence: b.confidence, ...links },
  });
  res.json({
    ru: b.ru, en: b.en, confidence: b.confidence.toLowerCase(), created: false,
    ...(existing.en !== b.en ? { previousEn: existing.en } : {}),
    ...(existing.confidence === "TRANSLITERATED" && b.confidence === "VERIFIED" ? { upgraded: true } : {}),
  });
}));

export default router;
