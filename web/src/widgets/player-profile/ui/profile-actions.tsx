import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { PlayerDetail } from "@/types/api";
import { pill } from "@/components/ui/pill";
import { profileLinks } from "@/entities/player";
import { SubscribePlayerButton } from "@/features/subscribe";
import { streamUrl } from "@/lib/derive";

type ProfileActionsProps = {
  player: PlayerDetail;
  live: PlayerDetail["streams"][number] | undefined;
};

const LINK_CLASS = pill({ tone: "ghost", size: "md" });

/** Subscribe, «Смотреть эфир» while live, and the player's profiles elsewhere. */
export const ProfileActions = ({ player, live }: ProfileActionsProps) => {
  const t = useTranslations("players");
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2.5 md:mt-5">
      <SubscribePlayerButton playerId={player.id} variant="solid" />
      {live && (
        <Link href={streamUrl(live)} className={LINK_CLASS}>
          {t("watchLive")}
        </Link>
      )}
      {profileLinks(player).map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
          {l.label}
        </a>
      ))}
    </div>
  );
};
