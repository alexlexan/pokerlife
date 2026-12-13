"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Tile } from "@/components/ui/tile";
import { AchievementShowcase } from "@/entities/achievement";
import { AvatarPicker } from "@/features/change-avatar";
import { NicknameForm } from "@/features/edit-nickname";
import { useMyProfile } from "@/entities/user";
import { formatMonthName } from "@/lib/format";

export const ProfileCard = () => {
  const t = useTranslations("me");
  const format = useFormatter();
  const { data: profile } = useMyProfile();
  return (
    <Tile className="p-5 md:p-7">
      <AvatarPicker nameSlot={<AchievementShowcase />} />
      {profile && (
        <p className="mt-3 text-sm text-muted-foreground">
          {t("memberSince", {
            date: `${formatMonthName(format, profile.memberSince.slice(0, 7), true)} ${profile.memberSince.slice(0, 4)}`,
          })}
        </p>
      )}
      <div className="my-6 h-px bg-line" />
      <NicknameForm />
    </Tile>
  );
};
