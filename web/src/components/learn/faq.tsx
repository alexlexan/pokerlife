// «Частые вопросы»: a <details> accordion (first one open, every answer in the DOM) + FAQPage JSON-LD.
import { JsonLd } from "@/components/seo/json-ld";
import type { LearnPage } from "@/content/learn/types";
import { richToPlain } from "@/lib/learn/cards";
import { RichText } from "./rich-text";

export function Faq({ items }: { items: LearnPage["faq"] }) {
  if (!items.length) return null;
  return (
    <>
      <div className="mt-4 flex flex-col gap-2.5 md:mt-5 md:gap-3">
        {items.map((f, i) => (
          <details key={i} open={i === 0} className="group rounded-xl border border-line bg-surface md:rounded-[14px]">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-3.5 text-sm font-semibold md:px-5 md:py-[18px] md:text-[15px] [&::-webkit-details-marker]:hidden">
              <span>{f.q}</span>
              <span aria-hidden className="flex-none text-muted-foreground">
                <span className="group-open:hidden">+</span>
                <span className="hidden group-open:inline">−</span>
              </span>
            </summary>
            <p className="-mt-1.5 px-4 pb-3.5 text-[13.5px] leading-[1.55] text-ink/82 md:-mt-2.5 md:px-5 md:pb-[18px] md:text-[14.5px] md:leading-[1.65]">
              <RichText text={f.a} />
            </p>
          </details>
        ))}
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: richToPlain(f.a) },
          })),
        }}
      />
    </>
  );
}
