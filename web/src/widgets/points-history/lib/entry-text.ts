// What a ledger row says (keys of the "me.history" namespace).
import type { PointsHistoryEntry } from "@/types/api";

type Key = [string] | [string, Record<string, string>];
/** sub: plain text (a market question) or an i18n key. */
export type EntryText = { title: Key; sub: string | [string] | null };

const pick = (ru: string, en: string | null, locale: string) => (locale === "en" && en ? en : ru);

export const entryText = (e: PointsHistoryEntry, locale: string): EntryText => {
  const question = e.market ? pick(e.market.question, e.market.questionEn, locale) : null;
  if (e.shopItem && (e.reason === "SPEND" || e.reason === "REFUND"))
    return { title: [e.reason === "SPEND" ? "shopSpend" : "shopRefund", { item: pick(e.shopItem.title, e.shopItem.titleEn, locale) }], sub: null };
  switch (e.reason) {
    case "STAKE":
      return { title: e.outcome ? ["stake", { outcome: pick(e.outcome.label, e.outcome.labelEn, locale) }] : ["stakePlain"], sub: question };
    case "PAYOUT":
      return { title: ["payout"], sub: question };
    case "REFUND":
      return { title: ["refund"], sub: question };
    case "REFERRAL":
      return {
        title: e.friend?.name ? ["referral", { name: e.friend.name }] : ["referralAnon"],
        sub: e.source ? [`refSource.${e.source}`] : null,
      };
    case "ACHIEVEMENT":
      return { title: e.achievement ? ["achievement", { title: pick(e.achievement.title, e.achievement.titleEn, locale) }] : ["achievementPlain"], sub: null };
    case "CHECKIN":
      return { title: ["checkin"], sub: null };
    case "QUIZ":
      return { title: ["quiz"], sub: null };
    case "SIGNUP":
      return { title: ["signup"], sub: null };
    case "SPEND":
      return { title: ["spend"], sub: null };
    default:
      return { title: ["adjust"], sub: null };
  }
};
