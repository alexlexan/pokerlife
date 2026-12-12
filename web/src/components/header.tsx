"use client";

import { Spade } from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { AuthButton } from "@/components/auth-button";
import { MobileMenu } from "@/components/mobile-menu";
import { ViewerAvatar } from "@/entities/viewer";
import { PointsChip } from "@/components/predictions/points-chip";
import { isNavActive } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { key: "home", href: "/" },
  { key: "players", href: "/players" },
  { key: "events", href: "/events" },
  { key: "streams", href: "/streams" },
  { key: "predictions", href: "/predictions" },
  { key: "learn", href: "/learn" },
] as const;

export function Header() {
  const t = useTranslations("nav");
  const tAuth = useTranslations("auth");
  const pathname = usePathname();
  const { data: session } = useSession();
  const user = session?.user;

  return (
    <header className="sticky top-0 z-50 pt-[env(safe-area-inset-top)] border-b border-ink/8 bg-ground/70 backdrop-blur-xl backdrop-saturate-150">
      <div className={cn(PAGE, "flex h-14 items-center gap-3 md:h-[68px] md:gap-4 xl:gap-8")}>
        <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-[-0.03em] md:text-xl">
          <Spade className="size-5 fill-brand text-brand drop-shadow-[0_0_10px_color-mix(in_srgb,var(--accent-brand)_55%,transparent)]" />
          <span className="md:max-lg:sr-only">PokerLife</span>
        </Link>

        {/* 768–1279px: tighter items and no «Главная» (the logo links home); 768–1023px also just the spade of the
            logo, and no avatar, sign-out an icon below 1280px — so logo + 5 sections + chip + auth fit when signed in */}
        <nav className="no-scrollbar hidden min-w-0 items-center gap-0.5 overflow-x-auto md:flex xl:gap-1">
          {NAV_ITEMS.map(({ key, href }) => (
            <Link
              key={key}
              href={href}
              className={cn(
                "shrink-0 rounded-full px-2.5 py-2 text-13 font-medium transition-colors lg:text-sm xl:px-3.5",
                key === "home" && "hidden xl:block",
                isNavActive(pathname, href)
                  ? "bg-surface-2 font-semibold text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(key)}
            </Link>
          ))}
        </nav>

        {/* phones (Doop MobileHeader): RU/EN, avatar (guest: «Войти») and ☰ — theme, points and sign-out live in the menu */}
        <div className="ml-auto flex items-center gap-1">
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
          <LocaleSwitcher />
          <PointsChip className="mx-1 hidden lg:flex" />
          {/* md–lg: just the daily +10 while it is open */}
          <PointsChip compact className="hidden md:block lg:hidden" />
          <div className={cn(user && "hidden md:block")}>
            <AuthButton />
          </div>
          {user && (
            <Link href="/me" aria-label={tAuth("profile")} className="mx-1 flex items-center rounded-full md:hidden">
              <ViewerAvatar className="size-8" />
            </Link>
          )}
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
