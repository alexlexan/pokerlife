"use client";

import { useRef, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { UserAvatar } from "@/entities/user";
import { pill } from "@/components/ui/pill";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { track } from "@/shared/lib/analytics";
import { useMyReferrals } from "../api/use-my-referrals";
import { referralUrl, shareLinks } from "../lib/share-links";
import { ShareIcons } from "./share-icons";
import { Coin } from "@/entities/points";

type InviteCardProps = { className?: string };

export const InviteCard = ({ className }: InviteCardProps) => {
  const t = useTranslations("me.invite");
  const format = useFormatter();
  const locale = useLocale();
  const { data, isError } = useMyReferrals();
  const field = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  // the link points at the site the user is on now (the card renders only in the browser: data comes after sign-in)
  const url = data ? referralUrl(data.code, window.location.origin, locale) : null;

  const copy = (link: string) => {
    const select = () => field.current?.select();
    if (!navigator.clipboard) return select();
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      track("invite", { method: "copy" });
      setTimeout(() => setCopied(false), 2000);
    }, select);
  };

  return (
    <section className={cn("rounded-tile border border-brand/25 bg-linear-to-b from-brand/14 to-surface p-6", className)}>
      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">{t("eyebrow")}</span>
      <h2 className="mt-2 font-display text-2xl font-bold leading-tight tracking-tight">{t("title")}</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("text")}</p>
      {data && url ? (
        <>
          <input
            ref={field}
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={t("copy")}
            className="mt-5 w-full truncate rounded-full border border-line bg-surface-2 px-4 py-3 text-15 outline-none"
          />
          <button
            type="button"
            className={cn(pill({ tone: "solid" }), "mt-3 w-full")}
            onClick={() => copy(url)}
          >
            {copied ? t("copied") : t("copy")}
          </button>
          <ShareIcons
            links={shareLinks(url, t("shareText"))}
            label={t("share")}
            onShare={(method) => track("invite", { method })}
          />
        </>
      ) : isError ? (
        <p className="mt-5 text-sm text-muted-foreground">{t("error")}</p>
      ) : (
        <div className="mt-5 h-[100px] animate-pulse rounded-2xl bg-surface-2" aria-hidden />
      )}
      {data && data.count > 0 && (
        <div className="mt-5 flex items-center gap-3 border-t border-line pt-5">
          <div className="flex -space-x-2.5">
            {data.friends.slice(0, 3).map((f, i) => (
              <UserAvatar key={i} src={f.image} name={f.name ?? ""} look={f.look} size={32} className="ring-2 ring-surface" />
            ))}
          </div>
          <span className="text-sm">{t("friends", { count: data.count })}</span>
          <span className="ml-auto inline-flex items-center gap-1.5 font-display text-lg font-bold">
            <Coin />+{formatNumber(format, data.earned)}
          </span>
        </div>
      )}
    </section>
  );
};
