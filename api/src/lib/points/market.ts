// api/src/lib/points/market.ts — market status rules and the public DTO (shared by public and agent routes).
import type { MarketStatus, Prisma } from "../../generated/prisma/client";

/** Public status: an OPEN market past its closesAt is CLOSED (no background job flips it). */
export function effectiveStatus(m: { status: MarketStatus; closesAt: Date }, now: Date): MarketStatus {
  return m.status === "OPEN" && m.closesAt <= now ? "CLOSED" : m.status;
}

export function acceptsStakes(m: { status: MarketStatus; closesAt: Date }, now: Date): boolean {
  return effectiveStatus(m, now) === "OPEN";
}

/** `?status=` of GET /markets → where; null = unknown value (400). DRAFT is never public. */
export function statusWhere(status: string, now: Date): Prisma.MarketWhereInput | null {
  switch (status) {
    case "open": return { status: "OPEN", closesAt: { gt: now } };
    case "closed": return { OR: [{ status: "CLOSED" }, { status: "OPEN", closesAt: { lte: now } }] };
    case "resolved": return { status: { in: ["RESOLVED", "VOID"] } };
    case "all": return { status: { not: "DRAFT" } };
    default: return null;
  }
}

export const MARKET_SELECT = {
  slug: true, kind: true, question: true, questionEn: true, rules: true, rulesEn: true,
  closesAt: true, status: true, winnerId: true, resolvedAt: true,
  festival: { select: { slug: true, series: true, nameEn: true, nameRu: true } },
  player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true } },
  outcomes: {
    orderBy: { sort: "asc" },
    select: { id: true, label: true, labelEn: true, pool: true, player: { select: { slug: true, photoUrl: true } } },
  },
  _count: { select: { stakes: true } },
} as const satisfies Prisma.MarketSelect;

export type MarketRow = Prisma.MarketGetPayload<{ select: typeof MARKET_SELECT }>;

export function marketDto(m: MarketRow, now: Date) {
  const pool = m.outcomes.reduce((n, o) => n + o.pool, 0);
  return {
    slug: m.slug,
    kind: m.kind,
    question: m.question,
    questionEn: m.questionEn,
    rules: m.rules,
    rulesEn: m.rulesEn,
    closesAt: m.closesAt.toISOString(),
    status: effectiveStatus(m, now),
    winnerId: m.winnerId,
    resolvedAt: m.resolvedAt?.toISOString() ?? null,
    festival: m.festival,
    player: m.player,
    outcomes: m.outcomes.map((o) => ({
      id: o.id,
      label: o.label,
      labelEn: o.labelEn,
      pool: o.pool,
      pct: pool ? Math.round((o.pool * 100) / pool) : 0,
      player: o.player,
    })),
    pool,
    predictions: m._count.stakes,
  };
}

export type MarketDto = ReturnType<typeof marketDto>;
