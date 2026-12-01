"use client";

import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";

export function LocaleSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const toggle = () => {
    router.replace(pathname, { locale: locale === "ru" ? "en" : "ru" });
  };

  return (
    <button type="button" onClick={toggle} className="h-[34px] cursor-pointer px-2 text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground">
      {locale === "ru" ? "EN" : "RU"}
    </button>
  );
}
