"use client";

import { useId, useState, type ComponentType } from "react";
import { Briefcase, ChevronRight, LogOut, Menu, ShoppingBag, TrendingUp, TriangleAlert, X } from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import { releasePushDevice } from "@/features/notification-settings";
import { goToSignIn } from "@/shared/api";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { MobileMenuLearn } from "@/components/mobile-menu-learn";
import { FeedbackDialog } from "@/components/feedback/feedback-dialog";
import { PointsChip } from "@/widgets/points-chip";
import { UserName, ViewerAvatar, useMyProfile } from "@/entities/user";
import { pill } from "@/components/ui/pill";
import { Coin, useMyPoints } from "@/entities/points";
import { useIsDesktop } from "@/shared/lib";
import { isNavActive } from "@/lib/derive";
import { formatNumber } from "@/lib/format";
import { FOCUS_RING, FOCUS_RING_INSET } from "@/lib/ui";
import { cn } from "@/lib/utils";

const ROW = cn("flex items-center gap-3 rounded-[14px] p-2 transition-colors hover:bg-surface-2", FOCUS_RING_INSET);

/**
 * Phones: the ☰ button of the header and its right-side drawer (Doop frame Yt1uKMrYvA) with what the 4-tab bar
 * leaves out — Прогнозы (balance), Обучение, Партнёрам, Сообщить о проблеме, language, theme, profile + check-in.
 * Closes on navigation: it is open only for the path it was opened on (and never on desktop widths).
 */
export function MobileMenu() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const desktop = useIsDesktop();
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const [bugOpen, setBugOpen] = useState(false);
  const menuId = useId();
  // a path change closes the menu for good: back/forward to the path it was opened on must not reopen it
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpenedAt(null);
  }
  const open = openedAt === pathname && !desktop;
  const close = () => setOpenedAt(null);

  return (
    <>
      <button
        type="button"
        aria-label={t("menu")}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpenedAt(pathname)}
        className={cn(
          "grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] text-foreground transition-colors hover:bg-surface md:hidden",
          FOCUS_RING,
        )}
      >
        <Menu aria-hidden className="size-6" />
      </button>

      <Sheet open={open} onOpenChange={(next) => (next ? setOpenedAt(pathname) : close())}>
        <SheetContent
          id={menuId}
          side="right"
          showCloseButton={false}
          className="gap-0 overflow-y-auto border-line bg-surface px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] data-[side=right]:w-[328px] data-[side=right]:max-w-[calc(100vw-2.5rem)]"
        >
          <div className="flex h-14 shrink-0 items-center justify-between pl-2">
            <SheetTitle className="font-display text-xl font-bold tracking-[-0.03em]">{t("menuTitle")}</SheetTitle>
            <SheetClose
              render={
                <button
                  type="button"
                  aria-label={t("closeMenu")}
                  className={cn("grid size-10 cursor-pointer place-items-center rounded-xl bg-surface-2 text-foreground", FOCUS_RING)}
                />
              }
            >
              <X aria-hidden className="size-[22px]" />
            </SheetClose>
          </div>

          <MenuBody
            pathname={pathname}
            onNavigate={close}
            onReportProblem={() => {
              close();
              setBugOpen(true);
            }}
          />
        </SheetContent>
      </Sheet>

      <FeedbackDialog open={bugOpen} onOpenChange={setBugOpen} />
    </>
  );
}

function MenuBody({
  pathname,
  onNavigate,
  onReportProblem,
}: {
  pathname: string;
  onNavigate: () => void;
  onReportProblem: () => void;
}) {
  const t = useTranslations("nav");
  const footer = useTranslations("footer");

  return (
    <>
      <nav className="mt-2 flex flex-col gap-0.5" aria-label={t("menuTitle")}>
        <SectionLink
          href="/predictions"
          icon={TrendingUp}
          title={t("predictions")}
          hint={t("predictionsHint")}
          active={isNavActive(pathname, "/predictions")}
          trailing={<Balance />}
          onNavigate={onNavigate}
        />
        <MobileMenuLearn pathname={pathname} onNavigate={onNavigate} />
      </nav>

      <div className="mx-2 my-3 h-px shrink-0 bg-line" />

      <div className="flex flex-col">
        <Link href="/partners" onClick={onNavigate} className={cn(ROW, "text-sm font-medium")}>
          <span className="grid size-8 shrink-0 place-items-center text-muted-foreground">
            <Briefcase aria-hidden className="size-5" />
          </span>
          {footer("partners")}
        </Link>
        <button type="button" onClick={onReportProblem} className={cn(ROW, "cursor-pointer text-left text-sm font-medium")}>
          <span className="grid size-8 shrink-0 place-items-center text-muted-foreground">
            <TriangleAlert aria-hidden className="size-5" />
          </span>
          {footer("reportProblem")}
        </button>
      </div>

      <div className="mt-auto flex flex-col gap-2.5 px-1 pt-6">
        <LanguageRow />
        <ThemeRow />
        <Account onNavigate={onNavigate} />
      </div>
    </>
  );
}

function SectionLink({
  href,
  icon: Icon,
  title,
  hint,
  active,
  trailing,
  onNavigate,
}: {
  href: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  hint: string;
  active: boolean;
  trailing: React.ReactNode;
  onNavigate: () => void;
}) {
  return (
    <Link href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cn(ROW, "py-2.5", active && "bg-surface-2")}>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-brand">
        <Icon aria-hidden className="size-[22px]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-base font-semibold">{title}</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </span>
      {trailing}
    </Link>
  );
}

/** The points balance on the «Прогнозы» row; nothing for guests. */
function Balance() {
  const format = useFormatter();
  const { data: session } = useSession();
  const { data } = useMyPoints();
  if (!session || !data) return <ChevronRight aria-hidden className="size-[18px] shrink-0 text-muted-foreground" />;
  return (
    <span className="num flex h-[26px] shrink-0 items-center gap-1.5 rounded-full bg-surface-2 px-2.5 text-xs font-semibold">
      <Coin className="size-3.5" />
      {formatNumber(format, data.points)}
    </span>
  );
}

function Segmented<T extends string>({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: T | undefined;
  items: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex items-center justify-between px-1">
      <span className="text-13 text-muted-foreground">{label}</span>
      <div role="group" aria-label={label} className="inline-flex rounded-full border border-line bg-surface-2 p-[3px]">
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={active}
              onClick={() => !active && onChange(item.value)}
              className={cn(
                "h-8 cursor-pointer rounded-full px-3.5 text-sm font-semibold transition-colors",
                FOCUS_RING_INSET,
                active ? "bg-ink text-ground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function LanguageRow() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Segmented
      label={t("language")}
      value={locale}
      items={[
        { value: "ru", label: "RU" },
        { value: "en", label: "EN" },
      ]}
      onChange={(next) => router.replace(pathname, { locale: next })}
    />
  );
}

function ThemeRow() {
  const t = useTranslations("nav");
  const theme = useTranslations("theme");
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Segmented
      label={t("theme")}
      value={resolvedTheme === "light" ? "light" : "dark"}
      items={[
        { value: "dark", label: theme("dark") },
        { value: "light", label: theme("light") },
      ]}
      onChange={setTheme}
    />
  );
}

/** Signed in: avatar, name, «Выйти», the balance chip with the daily +10 and «В магазин». Guest: «Войти», the chip with
 * «Забрать +15» (→ sign-in) and «В магазин». */
function Account({ onNavigate }: { onNavigate: () => void }) {
  const auth = useTranslations("auth");
  const { data: session } = useSession();
  const { data: profile } = useMyProfile();
  const user = session?.user;

  if (!user) {
    return (
      <div className="mt-1 flex flex-col gap-3">
        <button type="button" onClick={goToSignIn} className={cn(pill({ tone: "solid" }), "w-full")}>
          {auth("signIn")}
        </button>
        <PointsChip className="w-fit" popover={false} />
        <ShopRow onNavigate={onNavigate} />
      </div>
    );
  }

  return (
    <div className="mt-1 flex flex-col gap-3 rounded-2xl border border-line bg-surface-2 p-3">
      <div className="flex items-center gap-2.5">
        <Link href="/me" onClick={onNavigate} aria-label={auth("profile")} className="flex shrink-0 items-center rounded-full">
          <ViewerAvatar size={40} />
        </Link>
        <UserName name={profile?.name ?? user.name ?? ""} look={profile?.look} className="flex-1 text-sm font-semibold" />
        <button
          type="button"
          onClick={async () => {
            // this browser stops getting the signed-out user's push notifications
            await releasePushDevice(session?.accessToken);
            await signOut();
          }}
          className={cn(pill({ tone: "ghost", size: "sm" }), "shrink-0")}
        >
          <LogOut aria-hidden className="size-4" />
          {auth("signOut")}
        </button>
      </div>
      <PointsChip className="w-fit" popover={false} />
      <ShopRow onNavigate={onNavigate} />
    </div>
  );
}

function ShopRow({ onNavigate }: { onNavigate: () => void }) {
  const shop = useTranslations("shop.popover");
  return (
    <Link href="/shop" onClick={onNavigate} className={cn(ROW, "-mx-1 -mt-1 text-sm font-medium")}>
      <span className="grid size-8 shrink-0 place-items-center text-brand-text">
        <ShoppingBag aria-hidden className="size-5" />
      </span>
      <span className="flex-1">{shop("toShop")}</span>
      <ChevronRight aria-hidden className="size-[18px] shrink-0 text-muted-foreground" />
    </Link>
  );
}
