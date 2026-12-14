"use client";

import { Spade } from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { AuthButton } from "@/components/auth-button";
import { MobileMenu } from "@/components/mobile-menu";
import { HeaderNav } from "@/components/header-nav";
import { ViewerAvatar } from "@/entities/user";
import { PointsChip } from "@/widgets/points-chip";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function Header() {
  const tAuth = useTranslations("auth");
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
        <HeaderNav />

        {/* phones (Doop MobileHeader): RU/EN, avatar (guest: «Войти») and ☰ — theme, points and sign-out live in the menu */}
        <div className="ml-auto flex items-center gap-1">
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
          <LocaleSwitcher />
          <PointsChip className="mx-1 hidden lg:flex" />
          {/* md–lg: the same chip with a short «+10» bonus button */}
          <PointsChip compact className="hidden md:flex lg:hidden" />
          <div className={cn(user && "hidden md:block")}>
            <AuthButton />
          </div>
          {user && (
            <Link href="/me" aria-label={tAuth("profile")} className="mx-1 flex items-center rounded-full md:hidden">
              <ViewerAvatar size={32} />
            </Link>
          )}
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
