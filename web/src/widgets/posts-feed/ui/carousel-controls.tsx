"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { dotWindow, MAX_DOTS } from "../lib/dot-window";

type ArrowButtonProps = {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: ReactNode;
};

const ArrowButton = ({ label, onClick, disabled, children }: ArrowButtonProps) => (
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

type CarouselControlsProps = {
  total: number;
  selected: number;
  onPrev: () => void;
  onNext: () => void;
  onDot: (index: number) => void;
};

/** Arrows (desktop) around a sliding window of dots; the window's edge dots shrink when the list goes on. */
export const CarouselControls = ({ total, selected, onPrev, onNext, onDot }: CarouselControlsProps) => {
  const t = useTranslations("stories");
  const dots = dotWindow(total, selected);
  const isEdge = (i: number) => total > MAX_DOTS && (i === dots[0] || i === dots[dots.length - 1]) && i !== selected;

  return (
    <div className="mt-5 flex items-center justify-center gap-4">
      <ArrowButton label={t("prev")} onClick={onPrev} disabled={selected === 0}>
        <ChevronLeft className="size-[18px]" />
      </ArrowButton>
      <div className="flex items-center gap-1.5">
        {dots.map((i) => (
          <button
            key={i}
            type="button"
            aria-label={String(i + 1)}
            onClick={() => onDot(i)}
            className={cn(
              "h-2 cursor-pointer rounded-full transition-all",
              i === selected ? "w-[22px] bg-brand" : isEdge(i) ? "h-1.5 w-1.5 bg-line" : "w-2 bg-line",
            )}
          />
        ))}
      </div>
      <ArrowButton label={t("next")} onClick={onNext} disabled={selected >= total - 1}>
        <ChevronRight className="size-[18px]" />
      </ArrowButton>
    </div>
  );
};
