import { AccountsCard } from "./accounts-card";
import { ProfileCard } from "./profile-card";

type ProfileSettingsProps = {
  /** Telegram bot id (the API's /auth/telegram/config, read on the server), or null: the Telegram row hides. */
  telegramBotId: string | null;
  /** X_CLIENT_ID and X_CLIENT_SECRET are set: the X row shows. */
  xEnabled: boolean;
};

/** Tab «Профиль»: the profile card and «Аккаунты» under it. Part 5 adds «Уведомления» in the right column. */
export const ProfileSettings = ({ telegramBotId, xEnabled }: ProfileSettingsProps) => (
  <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[420px_minmax(0,1fr)]">
    <div className="flex min-w-0 flex-col gap-5">
      <ProfileCard />
      <AccountsCard telegramBotId={telegramBotId} xEnabled={xEnabled} />
    </div>
  </div>
);
