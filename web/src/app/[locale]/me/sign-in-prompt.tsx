"use client";

import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { Tile } from "@/components/ui/tile";

export function SignInPrompt() {
  const t = useTranslations("me");
  return (
    <Tile className="flex flex-col items-start gap-4 p-7">
      <p className="text-muted-foreground">{t("signInPrompt")}</p>
      <button type="button" className={pill({ tone: "solid" })} onClick={() => signIn("google")}>
        {t("signIn")}
      </button>
    </Tile>
  );
}
