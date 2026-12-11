// Placeholder until Task 10 ports frame hbV_WtO62y; keep the structure identical to ru/texas-holdem.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "texas-holdem",
  title: "Texas Hold'em",
  level: "beginner",
  minutes: 12,
  lead: "Two hole cards each, five community cards on the board and four betting rounds.",
  heroCards: ["As", "Ah"],
  sections: [
    {
      id: "basics",
      title: "The rules in brief",
      blocks: [{ t: "p", text: "Make the best five-card hand from any of your two hole cards and the five on the board." }],
    },
  ],
  faq: [],
  related: [],
  tile: { text: "The most popular game: two cards in hand, five on the board.", tone: "green", cards: ["As", "Ah"] },
  seo: {
    title: "Texas Hold'em rules",
    description: "Texas Hold'em rules in plain language: blinds, betting rounds and the showdown.",
  },
} satisfies LearnPage;

export default page;
