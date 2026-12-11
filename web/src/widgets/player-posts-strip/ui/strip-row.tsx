import type { ReactNode, Ref } from "react";

type StripRowProps = {
  ref?: Ref<HTMLDivElement>;
  onScroll?: () => void;
  children: ReactNode;
};

/** The scrolling row: edge to edge, the first and last cards line up with the page content (PAGE: max 1280, padding 16/56). */
export const StripRow = ({ ref, onScroll, children }: StripRowProps) => (
  <div
    ref={ref}
    onScroll={onScroll}
    className="no-scrollbar grid snap-x snap-mandatory auto-cols-[min(296px,82vw)] grid-flow-col grid-rows-[236px] gap-3 overflow-x-auto [--edge:16px] px-(--edge) scroll-px-(--edge) md:auto-cols-[340px] md:gap-4 md:[--edge:max(56px,calc((100%-1280px)/2+56px))]"
  >
    {children}
  </div>
);
