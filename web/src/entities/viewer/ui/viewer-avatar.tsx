// web/src/entities/viewer/ui/viewer-avatar.tsx
"use client";

import { useSession } from "next-auth/react";
import { Avatar } from "@/components/ui/avatar";
import { useMyProfile } from "../api/use-my-profile";

type ViewerAvatarProps = { className?: string; sizes?: string };

/** The signed-in user's picture: uploaded avatar → Google picture → initials. Nothing for a guest. */
export const ViewerAvatar = ({ className, sizes }: ViewerAvatarProps) => {
  const { data: session } = useSession();
  const { data: profile } = useMyProfile();
  if (!session?.user) return null;
  const name = profile?.name ?? session.user.name ?? "";
  return <Avatar src={profile?.image ?? session.user.image} name={name} className={className} sizes={sizes} />;
};
