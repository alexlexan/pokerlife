"use client";

interface ScrollToFeedButtonProps {
  label: string;
}

export function ScrollToFeedButton({ label }: ScrollToFeedButtonProps) {
  return (
    <button
      onClick={() => document.getElementById("feed")?.scrollIntoView({ behavior: "smooth" })}
      className="rounded-md bg-primary px-6 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
    >
      {label}
    </button>
  );
}
