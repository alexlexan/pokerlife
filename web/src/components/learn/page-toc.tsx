"use client";
// «На странице»: a sticky sidebar from lg (with the read-time card), a <details> dropdown below lg.
// Highlights the section being read: the last one whose top has passed under the header.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export interface TocItem {
  id: string;
  title: string;
}

const OFFSET = 120; // header (68px) + some air

/** Both variants are mounted (CSS hides one); only the visible one (`lg`) runs the scroll listener. */
function useIsLg() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(min-width: 1024px)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => false,
  );
}

function useActiveId(items: TocItem[], enabled: boolean) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = items[0]?.id;
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top <= OFFSET) current = it.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [items, enabled]);
  return active;
}

function Links({ items, active, onPick }: { items: TocItem[]; active?: string; onPick?: () => void }) {
  return (
    <>
      {items.map((it) => (
        <a
          key={it.id}
          href={`#${it.id}`}
          onClick={onPick}
          aria-current={it.id === active ? "location" : undefined}
          className={cn(
            "block border-l-2 px-3 py-2 text-[13.5px] leading-snug transition-colors",
            it.id === active
              ? "border-brand font-semibold text-ink"
              : "border-line text-muted-foreground hover:text-ink",
          )}
        >
          {it.title}
        </a>
      ))}
    </>
  );
}

/** Sidebar (lg+): sticky list and the «Читать N мин» card (`note` under it: the update date or the level). */
export function PageTocAside({
  items,
  minutes,
  note,
  prereq,
  extra,
}: {
  items: TocItem[];
  minutes: string;
  note: string;
  /** «Нужно знать …» under the note. */
  prereq?: string;
  /** Extra cards under the read card, inside the same sticky container (strategy: «Путь новичка»). */
  extra?: React.ReactNode;
}) {
  const t = useTranslations("learn");
  const active = useActiveId(items, useIsLg());
  return (
    <div className="sticky top-[92px]">
      <span className="eyebrow">{t("toc")}</span>
      <nav aria-label={t("toc")} className="mt-3">
        <Links items={items} active={active} />
      </nav>
      <div className="mt-7 rounded-[14px] border border-line bg-surface p-4">
        <span className="eyebrow">{t("read")}</span>
        <b className="mt-1.5 block font-display text-[22px]">{minutes}</b>
        <span className="block text-[12.5px] text-muted-foreground">{note}</span>
        {prereq && <span className="mt-2 block text-[12.5px] leading-snug text-muted-foreground">{prereq}</span>}
      </div>
      {extra}
    </div>
  );
}

/** Dropdown (below lg): «На странице · <current section>». */
export function PageTocDropdown({ items }: { items: TocItem[] }) {
  const t = useTranslations("learn");
  const active = useActiveId(items, !useIsLg());
  const ref = useRef<HTMLDetailsElement>(null);
  const current = items.find((i) => i.id === active)?.title;
  return (
    <details ref={ref} className="group mt-5 rounded-xl border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm [&::-webkit-details-marker]:hidden">
        <span className="eyebrow flex-none">{t("toc")}</span>
        <span className="min-w-0 flex-1 truncate">{current}</span>
        <span aria-hidden className="text-muted-foreground transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <nav aria-label={t("toc")} className="px-2 pb-3">
        <Links items={items} active={active} onPick={() => ref.current?.removeAttribute("open")} />
      </nav>
    </details>
  );
}
