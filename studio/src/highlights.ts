import solver from "pokersolver";
import pitchfinder from "pitchfinder";

type Table = {
  hero?: string;
  board?: string;
  action?: string[];
  showdown?: string;
};

const cards = (text = "") => text.match(/\b[2-9TJQKA][cdhs]\b/g) ?? [];

export function riverBluff(hand: Table) {
  const board = cards(hand.board);
  const hero = cards(hand.hero);
  const seven = [...board, ...hero];
  if (board.length !== 5 || hero.length !== 2 || new Set(seven).size !== 7)
    return;
  const ranks = new Set(board.map((card) => card[0]));
  if (hero[0][0] === hero[1][0] || hero.some((card) => ranks.has(card[0])))
    return;
  const made = solver.Hand.solve(seven);
  if (made.rank > 3 || made.rank !== solver.Hand.solve(board).rank) return;

  let river = false;
  let bet: string | undefined;
  for (const action of hand.action ?? []) {
    const street = action.match(/\b(preflop|flop|turn|river)\b/i)?.[0];
    if (street) river = street.toLowerCase() === "river";
    if (!river) continue;
    const aggression = action.match(
      /\bhero\s+(?:\([^)]*\)\s+)?(?:goes )?(?:bets?|raises?|shoves?|jams?|all[ -]in)\b/i,
    );
    if (aggression) bet = action;
    const response = aggression
      ? action.slice(aggression.index! + aggression[0].length)
      : action;
    if (
      bet &&
      /\bfolds?\b/i.test(response) &&
      !/\bhero\b.*\bfolds?\b/i.test(response)
    )
      return { bet, fold: action, combination: made.descr };
    if (/\b(raises?|calls?|shoves?|jams?)\b/i.test(response)) break;
  }
  if (bet) return { bet, combination: made.descr };
}

export function upset(hand: Table) {
  const board = cards(hand.board);
  const showdown = hand.showdown ?? "";
  const percentages = [...showdown.matchAll(/(\d+(?:\.\d+)?)\s*%/g)];
  if (board.length !== 5 || percentages.length !== 2) return;
  const [first, second] = percentages.map((match) => Number(match[1]));
  if (Math.abs(first + second - 100) > 0.1 || Math.max(first, second) < 65)
    return;
  const explicit = /\bhero\s+\d+(?:\.\d+)?%\s+vs\s+\d+(?:\.\d+)?%/i.test(
    showdown,
  );
  const pockets = explicit
    ? [cards(hand.hero), cards(showdown.slice(0, percentages[0].index))]
    : [
        showdown.slice(0, percentages[0].index),
        showdown.slice(percentages[0].index, percentages[1].index),
      ].map((segment) => {
        const pair = cards(segment);
        return !pair.length && /\bhero\b/i.test(segment)
          ? cards(hand.hero)
          : pair;
      });
  if (
    pockets.some((pair) => pair.length !== 2) ||
    new Set([...board, ...pockets.flat()]).size !== 9
  )
    return;
  const hands = pockets.map((pair) => solver.Hand.solve([...pair, ...board]));
  const winners = solver.Hand.winners(hands);
  const favorite = first > second ? 0 : 1;
  if (winners.length !== 1 || winners[0] === hands[favorite]) return;
  return {
    equity: Math.max(first, second),
    loser: pockets[favorite],
    winner: pockets[1 - favorite],
    combination: winners[0].descr,
  };
}

export function reactions(samples: Float32Array) {
  const detect = pitchfinder.YIN({ sampleRate: 16000 });
  const frames = [];
  for (let offset = 0; offset + 1024 <= samples.length; offset += 1600) {
    const frame = samples.subarray(offset, offset + 1024);
    const db =
      10 *
      Math.log10(
        frame.reduce((sum, sample) => sum + sample * sample, 0) / frame.length,
      );
    if (db < -48) continue;
    const hz = detect(frame);
    if (hz && hz >= 70 && hz <= 450)
      frames.push({ time: offset / 16000, hz, db });
  }
  const median = (values: number[]) =>
    values.sort((left, right) => left - right)[Math.floor(values.length / 2)];
  return (anchor: number, until: number) => {
    const baseline = frames.filter(
      (frame) => frame.time >= anchor - 35 && frame.time < anchor - 2,
    );
    if (baseline.length < 20) return null;
    const hz = median(baseline.map((frame) => frame.hz));
    const db = median(baseline.map((frame) => frame.db));
    const nearby = frames.filter(
      (frame) => frame.time >= anchor - 1 && frame.time < until,
    );
    let peak = null;
    for (let index = 0; index + 3 <= nearby.length; index++) {
      const group = nearby.slice(index, index + 3);
      if (group[2].time - group[0].time > 0.5) continue;
      const riseDb = Math.round(median(group.map((frame) => frame.db)) - db);
      const semitones = Math.round(
        12 * Math.log2(median(group.map((frame) => frame.hz)) / hz),
      );
      const score =
        Math.min(10, Math.max(0, riseDb)) + Math.min(8, Math.max(0, semitones));
      if (!peak || score > peak.score)
        peak = { time: group[1].time, riseDb, semitones, score };
    }
    return peak;
  };
}
