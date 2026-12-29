"use client";

import { useEffect, useRef, useState } from "react";
import { NavigationMenu } from "@base-ui/react/navigation-menu";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { scrollIfSameHash } from "@/components/learn-nav";
import { useLearnNav } from "@/components/use-learn-nav";
import { isNavActive } from "@/lib/derive";
import { FOCUS_RING, FOCUS_RING_INSET } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { key: "home", href: "/" },
  { key: "players", href: "/players" },
  { key: "events", href: "/events" },
  { key: "streams", href: "/streams" },
  { key: "predictions", href: "/predictions" },
  { key: "learn", href: "/learn" },
] as const;

const OPEN_DELAY = 80;
const CLOSE_DELAY = 200;
const PILL = "shrink-0 rounded-full text-13 font-medium transition-colors lg:text-sm";

/**
 * The header's sections from md up, on the base-ui NavigationMenu: «Обучение» is a link to /learn plus a chevron
 * trigger of the dropdown (Doop 2H0lrkYzPD). The panel is portaled, so the nav's horizontal scroll doesn't clip it.
 * Hovering the label opens it too (the trigger alone is base-ui's hover zone); a route change closes it.
 */
export const HeaderNav = () => {
  // loads the answer before the dropdown opens, so its rows don't jump
  useLearnNav();
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [value, setValue] = useState<string | null>(null);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setValue(null);
  }
  const learnRef = useRef<HTMLLIElement>(null);
  const overLabel = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const cancel = () => window.clearTimeout(timer.current);
  const schedule = (next: string | null, ms: number) => {
    cancel();
    timer.current = window.setTimeout(() => setValue(next), ms);
  };
  useEffect(() => cancel, []);

  return (
    <NavigationMenu.Root
      value={value}
      onValueChange={(next, details) => {
        // base-ui closes when the pointer leaves the chevron — not while it is on the label beside it
        if (next === null && details.reason === "trigger-hover" && overLabel.current) return;
        cancel();
        setValue(next);
      }}
      delay={OPEN_DELAY}
      closeDelay={CLOSE_DELAY}
      className="no-scrollbar hidden min-w-0 overflow-x-auto md:block"
    >
      <NavigationMenu.List className="flex items-center gap-0.5 xl:gap-1">
        {NAV_ITEMS.map(({ key, href }) => {
          const active = isNavActive(pathname, href);
          const tone = active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground";
          if (key !== "learn")
            return (
              <NavigationMenu.Item key={key} className={cn("shrink-0", key === "home" && "hidden xl:block")}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(PILL, "block px-2.5 py-2 xl:px-3.5", active ? "bg-surface-2" : "", tone, FOCUS_RING)}
                >
                  {t(key)}
                </Link>
              </NavigationMenu.Item>
            );
          return (
            <NavigationMenu.Item key={key} value="learn" ref={learnRef} className={cn(PILL, "flex items-center", active && "bg-surface-2")}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "mouse") return;
                  overLabel.current = true;
                  schedule("learn", OPEN_DELAY);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType !== "mouse") return;
                  overLabel.current = false;
                  schedule(null, CLOSE_DELAY);
                }}
                onClick={() => {
                  cancel();
                  setValue(null);
                }}
                className={cn("rounded-full py-2 pl-2.5 xl:pl-3.5", tone, FOCUS_RING_INSET)}
              >
                {t(key)}
              </Link>
              <NavigationMenu.Trigger
                aria-label={t("learnSections")}
                onPointerEnter={cancel}
                className={cn(
                  "grid cursor-pointer place-items-center self-stretch rounded-full pr-2 pl-1 xl:pr-3",
                  tone,
                  FOCUS_RING_INSET,
                )}
              >
                <ChevronDown aria-hidden className="size-3.5 transition-transform duration-150 in-data-popup-open:rotate-180" />
              </NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <LearnPanel onPointerEnter={cancel} onPointerLeave={() => schedule(null, CLOSE_DELAY)} />
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          );
        })}
      </NavigationMenu.List>

      <NavigationMenu.Portal>
        <NavigationMenu.Positioner anchor={learnRef} sideOffset={14} collisionPadding={8} className="z-[60]">
          <NavigationMenu.Popup className="relative w-[300px] rounded-[18px] border border-line bg-surface p-2 text-foreground shadow-[0_24px_60px_rgba(0,0,0,0.45)] outline-none transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0">
            <NavigationMenu.Arrow className="-top-[7px] size-3.5 rotate-45 border-t border-l border-line bg-surface" />
            <NavigationMenu.Viewport />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  );
};

type LearnPanelProps = { onPointerEnter: () => void; onPointerLeave: () => void };

const LearnPanel = ({ onPointerEnter, onPointerLeave }: LearnPanelProps) => {
  const t = useTranslations("nav");
  const tl = useTranslations("learn.tools.hub");
  const items = useLearnNav();
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-0.5" onPointerEnter={onPointerEnter} onPointerLeave={onPointerLeave}>
      {items.map(({ key, href, icon: Icon, tools }) => (
        <li key={key}>
          <NavigationMenu.Link
            render={<Link href={href} />}
            closeOnClick
            onClick={(e) => scrollIfSameHash(e, href, pathname)}
            className={cn("flex items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2", FOCUS_RING_INSET)}
          >
            <span className="grid size-[38px] shrink-0 place-items-center rounded-[11px] bg-brand/16 text-brand-text">
              <Icon aria-hidden className="size-5" />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[14.5px] font-semibold">{t(key)}</span>
              <span className="text-[12.5px] text-muted-foreground">{t(`${key}Hint`)}</span>
            </span>
          </NavigationMenu.Link>
          {tools && (
            <ul className="flex flex-col pr-2.5 pb-1.5 pl-[60px]">
              {tools.map(({ tool, href: toolHref }) => (
                <li key={tool}>
                  <NavigationMenu.Link
                    render={<Link href={toolHref} />}
                    closeOnClick
                    className={cn("flex h-8 items-center gap-2.5 rounded-lg px-1 text-sm font-medium transition-colors hover:text-brand-text", FOCUS_RING)}
                  >
                    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-brand" />
                    {tl(`${tool}.name`)}
                  </NavigationMenu.Link>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
};
