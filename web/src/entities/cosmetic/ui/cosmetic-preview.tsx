// web/src/entities/cosmetic/ui/cosmetic-preview.tsx — preview of any cosmetic id on a card (avatar in a frame, nick, badge).
import { Avatar } from "@/components/ui/avatar";
import { AvatarFrame } from "./avatar-frame";
import { StyledNick } from "./styled-nick";
import { OceanBadge } from "./ocean-badge";
import { lookKind } from "../lib/looks";

export type CosmeticPreviewProps = { id: string; avatarUrl: string | null; nickname: string; size?: "card" | "tile" };

export const CosmeticPreview = ({ id, avatarUrl, nickname, size = "card" }: CosmeticPreviewProps) => {
  const kind = lookKind(id);
  const px = size === "card" ? 84 : 72;
  if (kind === "FRAME") {
    return (
      <AvatarFrame frameId={id} size={px}>
        <Avatar src={avatarUrl} name={nickname} sizes={`${px}px`} className="size-full rounded-none font-display text-xl" />
      </AvatarFrame>
    );
  }
  if (kind === "NICK") return <StyledNick styleId={id} className="font-display text-[22px] font-bold tracking-[-0.02em]">{nickname}</StyledNick>;
  if (kind === "BADGE") return <OceanBadge badgeId={id} size={size === "card" ? 64 : 56} pips={size === "tile"} />;
  return null;
};
