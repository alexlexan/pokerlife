"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const t = useTranslations("theme");
  const next = resolvedTheme === "light" ? "dark" : "light";

  return (
    <button type="button" className="grid size-[34px] cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground" onClick={() => setTheme(next)} aria-label={t("toggle")}>
      <Sun className="size-4 dark:hidden" />
      <Moon className="hidden size-4 dark:block" />
    </button>
  );
}
