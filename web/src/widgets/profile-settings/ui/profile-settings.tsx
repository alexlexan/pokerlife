import type { ReactNode } from "react";
import { AccountsCard } from "./accounts-card";
import { AppearanceCard } from "./appearance-card";
import { ProfileCard } from "./profile-card";

type ProfileSettingsProps = {
  /** Telegram bot id (the API's /auth/telegram/config, read on the server), or null: the Telegram row hides. */
  telegramBotId: string | null;
  /** X_CLIENT_ID and X_CLIENT_SECRET are set: the X row shows. */
  xEnabled: boolean;
  /** The right column: «Уведомления» (widgets/notification-settings, passed in by the page — widgets don't import each other). */
  aside?: ReactNode;
};

/** Tab «Профиль»: the profile card, «Внешний вид» and «Аккаунты» on the left, «Уведомления» on the right from xl; one column below (at 1024 the right column was too narrow for the channel tiles). */
export const ProfileSettings = ({ telegramBotId, xEnabled, aside }: ProfileSettingsProps) => (
  <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[420px_minmax(0,1fr)]">
    <div className="flex min-w-0 flex-col gap-5">
      <ProfileCard />
      <AppearanceCard />
      <AccountsCard telegramBotId={telegramBotId} xEnabled={xEnabled} />
    </div>
    {aside && <div className="min-w-0">{aside}</div>}
  </div>
);
