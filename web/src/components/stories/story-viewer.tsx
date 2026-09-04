"use client";

import { useEffect, useRef } from "react";
import type { Story } from "@/types/api";

interface Props {
  stories: Story[];
  currentIndex: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function StoryViewer({
  stories,
  currentIndex,
  onClose,
  onPrev,
  onNext,
}: Props) {
  const story = stories[currentIndex];
  const videoRef = useRef<HTMLVideoElement>(null);
  const bgVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    videoRef.current?.play().catch(() => {});
    bgVideoRef.current?.play().catch(() => {});
  }, [currentIndex]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && currentIndex > 0) onPrev();
      if (e.key === "ArrowRight" && currentIndex < stories.length - 1) onNext();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, onPrev, onNext, currentIndex, stories.length]);

  if (!story) return null;

  const size = "min(70vh, 70vw)";

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex items-center justify-center"
      onClick={onClose}
    >
      {/* Blurred background */}
      <video
        ref={bgVideoRef}
        src={story.s3Url}
        className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-50"
        muted
        playsInline
        loop
        autoPlay
      />
      <div className="absolute inset-0 bg-black/40" />

      {/* Content */}
      <div
        className="relative flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Player info */}
        {story.player && (
          <div className="absolute -top-12 flex items-center gap-2">
            <span className="text-white text-xl font-bold drop-shadow">
              {story.player.nameRu ?? story.player.nameEn}
            </span>
          </div>
        )}

        {/* Close button */}
        <button
          onClick={onClose}
          className="fixed cursor-pointer top-10 right-10 text-white text-2xl leading-none hover:opacity-70"
          aria-label="Close"
        >
          ✕
        </button>

        {/* Circular video */}
        <div
          className="rounded-full overflow-hidden"
          style={{ width: size, height: size }}
        >
          <video
            ref={videoRef}
            src={story.s3Url}
            className="w-full h-full object-cover"
            autoPlay
            playsInline
            onEnded={currentIndex < stories.length - 1 ? onNext : onClose}
          />
        </div>

        {/* Prev button */}
        {currentIndex > 0 && (
          <button
            onClick={onPrev}
            className="absolute -left-14 top-1/2 -translate-y-1/2 text-white text-4xl leading-none hover:opacity-70 bg-black/30 rounded-full w-10 h-10 flex items-center justify-center"
            aria-label="Previous"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24px"
              height="24px"
              fill="none"
              viewBox="0 0 24 24"
            >
              <path
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="m15 18-6-6 6-6"
              ></path>
            </svg>
          </button>
        )}

        {/* Next button */}
        {currentIndex < stories.length - 1 && (
          <button
            onClick={onNext}
            className="absolute -right-14 top-1/2 -translate-y-1/2 text-white text-4xl leading-none hover:opacity-70 bg-black/30 rounded-full w-10 h-10 flex items-center justify-center"
            aria-label="Next"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24px"
              height="24px"
              fill="none"
              viewBox="0 0 24 24"
            >
              <path
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="m9 6 6 6-6 6"
              ></path>
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
