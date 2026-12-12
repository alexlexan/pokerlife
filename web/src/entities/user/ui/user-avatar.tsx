// web/src/entities/user/ui/user-avatar.tsx — any user's avatar wearing their frame (a plain circle without one).
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { UserLook } from "@/types/api";
import { FRAME_LOOKS } from "../lib/looks";
import { AvatarFrame } from "./avatar-frame";

export type UserAvatarProps = {
  src: string | null | undefined;
  name: string;
  look?: UserLook | null;
  /** Outer size in px, frame included. */
  size: number;
  sizes?: string;
  /** On the outer box (ring, shadow, margins). */
  className?: string;
  /** On the picture itself (e.g. the initials' font size). */
  avatarClassName?: string;
};

export const UserAvatar = ({ src, name, look, size, sizes, className, avatarClassName }: UserAvatarProps) => {
  const frameId = look?.frame ?? null;
  // a frame clips the picture to its own shape (hex, rounded square), so the picture itself stays square
  const framed = frameId !== null && frameId in FRAME_LOOKS;
  return (
    <AvatarFrame frameId={frameId} size={size} className={className}>
      <Avatar src={src ?? null} name={name} sizes={sizes} className={cn("size-full", framed && "rounded-none", avatarClassName)} />
    </AvatarFrame>
  );
};
