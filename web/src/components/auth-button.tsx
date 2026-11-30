"use client";

import { useSession, signIn, signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import Image from "next/image";

export function AuthButton() {
  const { data: session } = useSession();
  const t = useTranslations("auth");

  if (session?.user) {
    return (
      <div className="flex items-center gap-2">
        {session.user.image && (
          <Image
            src={session.user.image}
            alt={session.user.name ?? ""}
            width={28}
            height={28}
            className="rounded-full"
          />
        )}
        <Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={() => signOut()}>
          {t("signOut")}
        </Button>
      </div>
    );
  }

  return (
    <Button variant="outline" size="sm" className="h-9 rounded-full px-4" onClick={() => signIn("google")}>
      {t("signIn")}
    </Button>
  );
}
