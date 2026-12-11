"use client";
import { pill } from "@/components/ui/pill";

import { useSession, signIn, signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { RemoteImage } from "@/components/ui/remote-image";
import { cn } from "@/lib/utils";

export function AuthButton() {
  const { data: session } = useSession();
  const t = useTranslations("auth");

  if (session?.user) {
    return (
      <div className="flex items-center gap-2">
        {session.user.image && (
          <RemoteImage
            src={session.user.image}
            alt={session.user.name ?? ""}
            width={28}
            height={28}
            className="hidden rounded-full sm:block"
          />
        )}
        {/* phones: an icon instead of the avatar + word, so the header (with the daily +10) fits 360px */}
        <button type="button" className={cn(pill({ tone: "ghost", size: "sm" }), "max-sm:w-[34px] max-sm:px-0")} onClick={() => signOut()}>
          <LogOut aria-hidden className="size-4 sm:hidden" />
          <span className="max-sm:sr-only">{t("signOut")}</span>
        </button>
      </div>
    );
  }

  return (
    <button type="button" className={pill({ tone: "ghost", size: "sm" })} onClick={() => signIn("google")}>
      {t("signIn")}
    </button>
  );
}
