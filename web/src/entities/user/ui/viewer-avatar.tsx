// web/src/entities/user/ui/viewer-avatar.tsx
"use client";

import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";
import { useMyProfile } from "../api/use-my-profile";
import { UserAvatar } from "./user-avatar";

type ViewerAvatarProps = {
  /** Outer size in px, frame included. */
  size: number;
  /** On the outer box (ring, shadow, margins). */
  className?: string;
  /** On the picture itself (e.g. the initials' font size). */
  avatarClassName?: string;
  sizes?: string;
};

/** The signed-in user's picture in their frame: uploaded avatar → Google picture → initials. A grey circle while the session loads; nothing for a guest. */
export const ViewerAvatar = ({ size, className, avatarClassName, sizes }: ViewerAvatarProps) => {
  const { data: session, status } = useSession();
  const { data: profile } = useMyProfile();
  if (status === "loading") return <span aria-hidden className={cn("block shrink-0 rounded-full bg-surface-2", className)} style={{ width: size, height: size }} />;
  if (!session?.user) return null;
  const name = profile?.name ?? session.user.name ?? "";
  return <UserAvatar src={profile?.image ?? session.user.image} name={name} look={profile?.look} size={size} sizes={sizes} className={className} avatarClassName={avatarClassName} />;
};
