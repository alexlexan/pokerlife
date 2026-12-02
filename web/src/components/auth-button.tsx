"use client";
import { pill } from "@/components/ui/pill";

import { useSession, signIn, signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import { RemoteImage } from "@/components/ui/remote-image";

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
            className="rounded-full"
          />
        )}
        <button type="button" className={pill({ tone: "ghost", size: "sm" })} onClick={() => signOut()}>
          {t("signOut")}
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
