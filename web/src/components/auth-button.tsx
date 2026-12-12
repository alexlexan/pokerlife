"use client";
import { pill } from "@/components/ui/pill";

import { useSession, signOut } from "next-auth/react";
import { releasePushDevice } from "@/features/notification-settings";
import { goToSignIn } from "@/shared/api";
import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ViewerAvatar } from "@/entities/viewer";
import { cn } from "@/lib/utils";

export function AuthButton() {
  const { data: session } = useSession();
  const t = useTranslations("auth");

  if (session?.user) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/me" aria-label={t("profile")} className="hidden items-center rounded-full xl:flex">
          <ViewerAvatar className="size-7" />
        </Link>
        {/* below xl: no avatar and an icon instead of the word, so the header nav fits 768–1279px */}
        <button type="button" className={cn(pill({ tone: "ghost", size: "sm" }), "max-xl:w-[34px] max-xl:px-0")} onClick={async () => {
            // this browser stops getting the signed-out user's push notifications
            await releasePushDevice(session?.accessToken);
            await signOut();
          }}>
          <LogOut aria-hidden className="size-4 xl:hidden" />
          <span className="max-xl:sr-only">{t("signOut")}</span>
        </button>
      </div>
    );
  }

  return (
    <button type="button" className={pill({ tone: "ghost", size: "sm" })} onClick={goToSignIn}>
      {t("signIn")}
    </button>
  );
}
