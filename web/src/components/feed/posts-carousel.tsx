"use client";

import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PostSummary } from "@/types/api";
import { cn } from "@/lib/utils";
import { PostCardTall } from "./post-card-tall";

const MAX_DOTS = 7;
const PREFETCH_FROM_END = 5;

/** Indices of a sliding window of dots centred on the current slide. */
function dotWindow(total: number, current: number): number[] {
  if (total <= MAX_DOTS) return Array.from({ length: total }, (_, i) => i);
  const start = Math.min(Math.max(0, current - Math.floor(MAX_DOTS / 2)), total - MAX_DOTS);
  return Array.from({ length: MAX_DOTS }, (_, i) => start + i);
}

/** Sideways feed of tall cards; the focused card is full, neighbours are dimmed. */
export function PostsCarousel({
  posts,
  onExpand,
  onNearEnd,
}: {
  posts: PostSummary[];
  onExpand: (index: number) => void;
  onNearEnd: () => void;
}) {
  const t = useTranslations("stories");
  const [emblaRef, embla] = useEmblaCarousel({ align: "center", containScroll: false });
  const [selected, setSelected] = useState(0);

  const onSelect = useCallback(() => {
    if (!embla) return;
    const index = embla.selectedScrollSnap();
    setSelected(index);
    if (index >= posts.length - PREFETCH_FROM_END) onNearEnd();
  }, [embla, posts.length, onNearEnd]);

  useEffect(() => {
    if (!embla) return;
    embla.on("select", onSelect);
    embla.on("reInit", onSelect);
    return () => {
      embla.off("select", onSelect);
      embla.off("reInit", onSelect);
    };
  }, [embla, onSelect]);

  const dots = dotWindow(posts.length, selected);

  return (
    <div>
      <div ref={emblaRef} className="-mx-4 overflow-hidden md:mx-0">
        <div className="flex">
          {posts.map((post, i) => (
            <div key={post.id} className="h-[520px] min-w-0 flex-[0_0_85%] px-1.5 md:h-[640px] md:flex-[0_0_540px] md:px-2.5">
              <PostCardTall post={post} active={i === selected} eager={i === 0} onExpand={() => (i === selected ? onExpand(i) : embla?.scrollTo(i))} />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-center gap-4">
        <ArrowButton label={t("prev")} onClick={() => embla?.scrollPrev()} disabled={selected === 0}>
          <ChevronLeft className="size-[18px]" />
        </ArrowButton>
        <div className="flex items-center gap-1.5">
          {dots.map((i) => {
            const edge = posts.length > MAX_DOTS && (i === dots[0] || i === dots[dots.length - 1]) && i !== selected;
            return (
              <button
                key={i}
                type="button"
                aria-label={String(i + 1)}
                onClick={() => embla?.scrollTo(i)}
                className={cn(
                  "h-2 cursor-pointer rounded-full transition-all",
                  i === selected ? "w-[22px] bg-brand" : edge ? "w-1.5 h-1.5 bg-line" : "w-2 bg-line",
                )}
              />
            );
          })}
        </div>
        <ArrowButton label={t("next")} onClick={() => embla?.scrollNext()} disabled={selected >= posts.length - 1}>
          <ChevronRight className="size-[18px]" />
        </ArrowButton>
      </div>
    </div>
  );
}

function ArrowButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="hidden size-[42px] cursor-pointer place-items-center rounded-full border border-ink/14 bg-surface transition-opacity disabled:opacity-30 md:grid"
    >
      {children}
    </button>
  );
}
