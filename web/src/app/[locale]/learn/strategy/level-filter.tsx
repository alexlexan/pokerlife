"use client";
// Level filter of the strategy hub: ?level=beginner|intermediate|advanced hides other cards via data-level.
// Without JS (or without the param) every card is visible.
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import { usePathname, useRouter } from "@/i18n/navigation";

const LEVELS = ["beginner", "intermediate", "advanced"] as const;
type Level = (typeof LEVELS)[number];

export function LevelFilter({ counts }: { counts: Record<Level | "all", number> }) {
  const t = useTranslations();
  const raw = useSearchParams().get("level");
  // Whitelist: the value goes into a CSS selector below.
  const level = LEVELS.find((l) => l === raw) ?? null;
  const router = useRouter();
  const pathname = usePathname();
  const pick = (l: Level | null) => router.replace(l ? `${pathname}?level=${l}` : pathname, { scroll: false });
  const item = (key: Level | null, label: string, n: number) => (
    <Chip key={key ?? "all"} active={level === key} onClick={() => pick(key)} className="h-9 px-4 text-sm font-semibold">
      {label}
      <span className="rounded-full bg-surface-2 px-1.5 text-[11px] text-muted-foreground">{n}</span>
    </Chip>
  );
  return (
    <>
      <div className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {item(null, t("strategy.all"), counts.all)}
        {LEVELS.map((l) => item(l, t(`strategy.level.${l}`), counts[l]))}
      </div>
      {level && (
        // Unlayered, so it beats the Tailwind utilities (max-md:hidden on the extra cards).
        <style>{`[data-level]:not([data-level="${level}"]),[data-more],[data-count],[data-section]:not(:has([data-level="${level}"])){display:none}[data-level="${level}"]{display:block}`}</style>
      )}
    </>
  );
}
