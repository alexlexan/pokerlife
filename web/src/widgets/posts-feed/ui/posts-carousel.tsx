"use client";

import type { PostSummary } from "@/types/api";
import { PostCardTall } from "./card/post-card-tall";
import { useCarousel } from "../model/use-carousel";
import { CarouselControls } from "./carousel-controls";

type PostsCarouselProps = {
  posts: PostSummary[];
  onExpand: (index: number) => void;
  onNearEnd: () => void;
};

/** Sideways feed of tall cards; the focused card is full, neighbours are dimmed. A click on a neighbour scrolls to it. */
export const PostsCarousel = ({ posts, onExpand, onNearEnd }: PostsCarouselProps) => {
  const { emblaRef, selected, scrollTo, scrollPrev, scrollNext } = useCarousel(posts.length, onNearEnd);

  return (
    <div>
      <div ref={emblaRef} className="-mx-4 overflow-hidden md:mx-0">
        <div className="flex">
          {posts.map((post, i) => (
            <div key={post.id} className="h-[520px] min-w-0 flex-[0_0_85%] px-1.5 md:h-[640px] md:flex-[0_0_540px] md:px-2.5">
              <PostCardTall
                post={post}
                active={i === selected}
                eager={i === 0}
                onExpand={() => (i === selected ? onExpand(i) : scrollTo(i))}
              />
            </div>
          ))}
        </div>
      </div>
      <CarouselControls total={posts.length} selected={selected} onPrev={scrollPrev} onNext={scrollNext} onDot={scrollTo} />
    </div>
  );
};
