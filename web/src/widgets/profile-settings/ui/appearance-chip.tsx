// web/src/widgets/profile-settings/ui/appearance-chip.tsx — one owned cosmetic on /me «Внешний вид»: a toggle chip with a
// small preview (the avatar in that frame, the nick in that style, the badge) and the item's title.
import { OceanBadge, StyledNick, UserAvatar } from "@/entities/user";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { EquipBody } from "@/types/api";

export type AppearanceChipProps = {
  itemId: string;
  slot: EquipBody["slot"];
  title: string;
  equipped: boolean;
  /** A request is running: the chip stays focusable (aria-disabled) but ignores clicks. */
  pending: boolean;
  /** The viewer's picture and name, for the frame and nick previews. */
  avatarUrl: string | null;
  nickname: string;
  onClick: () => void;
};

const Preview = ({ itemId, slot, avatarUrl, nickname }: Pick<AppearanceChipProps, "itemId" | "slot" | "avatarUrl" | "nickname">) => {
  if (slot === "FRAME") {
    return <UserAvatar src={avatarUrl} name={nickname} look={{ frame: itemId, nick: null, badge: null }} size={36} sizes="36px" avatarClassName="text-xs" />;
  }
  if (slot === "NICK") {
    return <StyledNick styleId={itemId} className="block max-w-[9rem] truncate font-display text-sm font-bold">{nickname}</StyledNick>;
  }
  return <OceanBadge badgeId={itemId} size={24} />;
};

export const AppearanceChip = ({ itemId, slot, title, equipped, pending, avatarUrl, nickname, onClick }: AppearanceChipProps) => (
  <button
    type="button"
    aria-pressed={equipped}
    aria-disabled={pending}
    onClick={pending ? undefined : onClick}
    className={cn(
      "inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2.5 rounded-xl border py-1.5 pr-3 pl-2 text-left transition-colors aria-disabled:cursor-default aria-disabled:opacity-60",
      FOCUS_RING,
      equipped ? "border-brand bg-brand/10" : "border-line hover:border-ink/25",
    )}
  >
    <span aria-hidden className="flex shrink-0 items-center">
      <Preview itemId={itemId} slot={slot} avatarUrl={avatarUrl} nickname={nickname} />
    </span>
    <span className={cn("truncate text-13 font-semibold", equipped ? "text-brand" : "text-foreground")}>{title}</span>
  </button>
);
