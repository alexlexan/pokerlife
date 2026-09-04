"use client";

import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export function LocaleSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  const toggle = () => {
    router.replace(pathname, { locale: locale === "ru" ? "en" : "ru" });
  };

  return (
    <Button variant="ghost" size="sm" onClick={toggle} className="font-medium">
      {locale === "ru" ? "EN" : "RU"}
    </Button>
  );
}
