// Placeholder until Task 10 ports frame hbV_WtO62y; keep the structure identical to en/texas-holdem.ts.
import type { LearnPage } from "../types";

const page = {
  slug: "texas-holdem",
  title: "Техасский холдем",
  subtitle: "Texas Hold'em",
  level: "beginner",
  minutes: 12,
  lead: "Две закрытые карты у каждого, пять общих на столе и четыре круга торговли.",
  heroCards: ["As", "Ah"],
  sections: [
    {
      id: "basics",
      title: "Коротко о правилах",
      blocks: [{ t: "p", text: "Соберите лучшую комбинацию из пяти карт: любые из двух своих и пяти общих." }],
    },
  ],
  faq: [],
  related: [],
  tile: { text: "Самая популярная игра: две карты на руках и пять общих.", tone: "green", cards: ["As", "Ah"] },
  seo: {
    title: "Правила техасского холдема",
    description: "Правила техасского холдема простым языком: блайнды, круги торговли и вскрытие.",
  },
} satisfies LearnPage;

export default page;
