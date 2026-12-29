import { useRef, type RefObject } from "react";
import { Menu } from "@base-ui/react/menu";
import { CheckIcon, SlidersHorizontalIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { Quality } from "../lib/video";
import type { Player } from "../model/use-player";
import { PLAYER_RING, PlayerButton } from "./player-button";

const RATES = [0.75, 1, 1.25, 1.5, 2];
type Option = { value: string; label: string };
/** `stageRef`: in full screen only what is inside the player is visible, so menus open there. */
type SettingsProps = { player: Player; stageRef: RefObject<HTMLDivElement | null> };

/** The two settings with ready labels; quality only when there is a choice. */
const useSettings = (p: Player) => {
  const t = useTranslations("learnVideos");
  const format = useFormatter();
  const rates: Option[] = RATES.map((r) => ({ value: String(r), label: `${format.number(r)}×` }));
  const speed = { title: t("speed"), value: String(p.rate), options: rates, set: (v: string) => p.changeRate(Number(v)) };
  const quality = { title: t("quality"), value: p.quality as string, options: p.list.map((q): Option => ({ value: q.name, label: `${q.name}p` })), set: (v: string) => p.changeQuality(v as Quality["name"]) };
  return p.list.length > 1 ? [speed, quality] : [speed];
};

type OpenDetails = { event: Event };

/** Where focus goes when a menu closes: opened from the keyboard — back to its button; with a mouse or a finger — to the
 *  player, or Space would open the menu again instead of pausing. */
const useMenuFocus = (p: Player, stageRef: SettingsProps["stageRef"]) => {
  const byKey = useRef(false);
  return {
    onOpenChange: (open: boolean, { event }: OpenDetails) => {
      if (open) byKey.current = !(event instanceof MouseEvent) || event.detail === 0;
      p.hold(open);
    },
    back: () => (byKey.current ? true : stageRef.current),
  };
};

/** Desktop: one text button with a menu per setting. */
export const PlayerMenus = ({ player: p, stageRef }: SettingsProps) => {
  const focus = useMenuFocus(p, stageRef);
  return useSettings(p).map((s) => (
    <Menu.Root key={s.title} onOpenChange={focus.onOpenChange}>
      <Menu.Trigger aria-label={`${s.title}: ${s.options.find((o) => o.value === s.value)?.label}`} className={cn("tabular-nums h-9 shrink-0 cursor-pointer rounded-[10px] px-3 text-sm font-semibold text-white hover:bg-white/15 data-popup-open:bg-white/20", PLAYER_RING)}>
        {s.options.find((o) => o.value === s.value)?.label}
      </Menu.Trigger>
      <Menu.Portal container={stageRef}>
        <Menu.Positioner side="top" align="end" sideOffset={46} className="z-10 outline-none">
          <Menu.Popup
            finalFocus={focus.back}
            className="w-[196px] rounded-2xl border border-white/10 bg-[#14121c]/97 p-2 text-sm text-white outline-none"
          >
            <Menu.RadioGroup value={s.value} onValueChange={s.set}>
              <Menu.GroupLabel className="px-3 pt-1.5 pb-2 text-xs font-semibold text-white/60">{s.title}</Menu.GroupLabel>
              {s.options.map((o) => (
                <Menu.RadioItem key={o.value} value={o.value} closeOnClick className="flex h-[38px] cursor-pointer items-center justify-between rounded-[10px] px-3 outline-none data-checked:font-semibold data-highlighted:bg-white/12">
                  {o.label}
                  <Menu.RadioItemIndicator><CheckIcon className="size-4 text-brand" strokeWidth={3} /></Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  ));
};

/** Phone: one button that opens a bottom sheet with large options. */
export const PlayerSheet = ({ player: p, stageRef }: SettingsProps) => {
  const focus = useMenuFocus(p, stageRef);
  const t = useTranslations("learnVideos");
  return (
    <Sheet onOpenChange={focus.onOpenChange}>
      <SheetTrigger render={<PlayerButton label={t("settings")} className="absolute top-1 right-1" />}>
        <SlidersHorizontalIcon />
      </SheetTrigger>
      <SheetContent side="bottom" container={p.fullscreen ? stageRef : undefined} finalFocus={focus.back} showCloseButton={false} className="gap-0 rounded-t-3xl border-ink/9 bg-surface px-4 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-ink/15" />
        <SheetTitle className="sr-only">{t("settings")}</SheetTitle>
        {useSettings(p).map((s) => (
          <div key={s.title} role="group" aria-label={s.title} className="mt-5">
            <p className="text-sm font-semibold">{s.title}</p>
            <div className="mt-2.5 flex gap-1.5">
              {s.options.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={o.value === s.value}
                  onClick={() => s.set(o.value)}
                  className={cn("tabular-nums h-11 flex-1 cursor-pointer rounded-xl text-sm font-semibold", o.value === s.value ? "bg-ink text-ground" : "bg-surface-2", FOCUS_RING)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </SheetContent>
    </Sheet>
  );
};
