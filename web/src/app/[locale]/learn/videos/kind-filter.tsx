"use client";
// Kind filter of the video list: ?kind=HAND hides the other cards via data-kind. Without JS every card is visible.
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { LearnVideoKind } from "@/types/api";

type KindFilterProps = { kinds: { kind: LearnVideoKind; n: number }[]; total: number };

export const KindFilter = ({ kinds, total }: KindFilterProps) => {
  const t = useTranslations("learnVideos");
  const raw = useSearchParams().get("kind");
  // whitelist: the value goes into a CSS selector below
  const active = kinds.find((k) => k.kind === raw)?.kind ?? null;
  const router = useRouter();
  const pathname = usePathname();
  const chip = (kind: LearnVideoKind | null, label: string, n: number) => (
    <Chip
      key={kind ?? "all"}
      active={active === kind}
      onClick={() => router.replace(kind ? `${pathname}?kind=${kind}` : pathname, { scroll: false })}
    >
      {label} · {n}
    </Chip>
  );
  return (
    <>
      <div className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {chip(null, t("all"), total)}
        {kinds.map((k) => chip(k.kind, t(`kind.${k.kind}`), k.n))}
      </div>
      {active && <style>{`[data-kind]:not([data-kind="${active}"]){display:none}`}</style>}
    </>
  );
};
