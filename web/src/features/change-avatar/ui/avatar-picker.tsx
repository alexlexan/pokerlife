// web/src/features/change-avatar/ui/avatar-picker.tsx
"use client";

import { useRef, type ReactNode } from "react";
import { Camera } from "lucide-react";
import { useTranslations } from "next-intl";
import { UserName, ViewerAvatar, lookOf, useMyProfile } from "@/entities/user";
import { ApiError } from "@/lib/api";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useDeleteAvatar, useUploadAvatar } from "../model/use-avatar";

type AvatarPickerProps = {
  className?: string;
  /** shown under the name (the /me achievements showcase, passed by the widget) */
  nameSlot?: ReactNode;
};

export const AvatarPicker = ({ className, nameSlot }: AvatarPickerProps) => {
  const t = useTranslations("me");
  const input = useRef<HTMLInputElement>(null);
  const { data: profile } = useMyProfile();
  const upload = useUploadAvatar();
  const remove = useDeleteAvatar();
  const pick = () => input.current?.click();
  const uploadFormatError = upload.error instanceof ApiError && (upload.error.status === 400 || upload.error.status === 413);
  const errorKey = upload.isError ? (uploadFormatError ? "avatar.error" : "avatar.errorGeneric") : remove.isError ? "avatar.errorGeneric" : null;

  return (
    <div className={cn("flex items-center gap-5", className)}>
      <div className="relative shrink-0">
        {/* the brand ring only around a bare avatar: a worn frame is the ring */}
        <ViewerAvatar
          size={104}
          sizes="112px"
          avatarClassName="text-2xl"
          className={cn(!lookOf(profile).frame && "ring-[3px] ring-surface ring-offset-0 shadow-[0_0_0_5px_var(--accent-brand)]")}
        />
        <button
          type="button"
          onClick={pick}
          disabled={upload.isPending}
          aria-label={t("avatar.upload")}
          className={cn("absolute -bottom-0.5 -right-0.5 z-10 grid size-9 place-items-center rounded-full bg-brand text-brand-foreground ring-[3px] ring-surface", FOCUS_RING, "disabled:opacity-60")}
        >
          <Camera className="size-4.5" aria-hidden />
        </button>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {/* a 24-letter name wraps (two lines at most) instead of widening the card on a phone */}
        <UserName wrap name={profile?.name ?? ""} look={profile?.look} badgeSize={20} className="line-clamp-2 font-display text-xl font-bold tracking-tight break-words hyphens-auto md:text-2xl" />
        {nameSlot}
        <div className="flex gap-3.5 text-sm font-semibold">
          <button type="button" onClick={pick} disabled={upload.isPending} className="cursor-pointer text-brand disabled:opacity-60">
            {upload.isPending ? t("avatar.uploading") : t("avatar.upload")}
          </button>
          {profile?.hasCustomAvatar && (
            <button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="cursor-pointer text-muted-foreground disabled:opacity-60">
              {t("avatar.remove")}
            </button>
          )}
        </div>
        {errorKey && <span className="text-xs text-[#ff5a5a]">{t(errorKey)}</span>}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload.mutate(file);
          e.target.value = "";
        }}
      />
    </div>
  );
};
