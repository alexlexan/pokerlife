import { ProfileCard } from "./profile-card";

/** Tab «Профиль». Parts 4–5 add «Аккаунты» under the card and «Уведомления» in the right column. */
export const ProfileSettings = () => (
  <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[420px_minmax(0,1fr)]">
    <div className="flex min-w-0 flex-col gap-5">
      <ProfileCard />
    </div>
  </div>
);
