"use client";

import { useState } from "react";
import { Coins } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/avatar";
import { pill } from "@/components/ui/pill";
import { formatNumber } from "@/lib/format";
import { SITE_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { useMyReferrals } from "../api/use-my-referrals";
import { referralUrl, shareLinks } from "../lib/share-links";
import { ShareIcons } from "./share-icons";

type InviteCardProps = { className?: string };

export const InviteCard = ({ className }: InviteCardProps) => {
  const t = useTranslations("me.invite");
  const format = useFormatter();
  const { data } = useMyReferrals();
  const [copied, setCopied] = useState(false);
  const url = data ? referralUrl(data.code, SITE_URL) : null;

  return (
    <section className={cn("rounded-tile border border-brand/25 bg-linear-to-b from-brand/14 to-surface p-6", className)}>
      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">{t("eyebrow")}</span>
      <h2 className="mt-2 font-display text-2xl font-bold leading-tight tracking-tight">{t("title")}</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("text")}</p>
      {data && url ? (
        <>
          <div className="mt-5 truncate rounded-full border border-line bg-surface-2 px-4 py-3 text-15">
            <span className="text-muted-foreground">{SITE_URL.replace(/^https?:\/\//, "")}/r/</span>
            {data.code}
          </div>
          <button
            type="button"
            className={cn(pill({ tone: "solid" }), "mt-3 w-full")}
            onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true))}
          >
            {copied ? t("copied") : t("copy")}
          </button>
          <ShareIcons links={shareLinks(url, t("shareText"))} label={t("share")} />
        </>
      ) : (
        <div className="mt-5 h-[100px] animate-pulse rounded-2xl bg-surface-2" aria-hidden />
      )}
      {data && data.count > 0 && (
        <div className="mt-5 flex items-center gap-3 border-t border-line pt-5">
          <div className="flex -space-x-2.5">
            {data.friends.slice(0, 3).map((f, i) => (
              <Avatar key={i} src={f.image} name={f.name ?? ""} className="size-8 ring-2 ring-surface" />
            ))}
          </div>
          <span className="text-sm">{t("friends", { count: data.count })}</span>
          <span className="ml-auto inline-flex items-center gap-1.5 font-display text-lg font-bold">
            <Coins className="size-4 text-live" aria-hidden />+{formatNumber(format, data.earned)}
          </span>
        </div>
      )}
    </section>
  );
};
