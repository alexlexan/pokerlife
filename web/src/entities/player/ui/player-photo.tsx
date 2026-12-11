import { RemoteImage } from "@/components/ui/remote-image";
import { slugGradient } from "@/lib/derive";
import { cn } from "@/lib/utils";

type PlayerPhotoProps = {
  player: { slug: string; photoUrl: string | null };
  /** Alt text and the source of the initial shown without a photo. */
  name: string;
  /** next/image `sizes`. */
  sizes: string;
  /** Classes of the initial without a photo (its size and colour). */
  initialClassName?: string;
  /** Above the fold: fetch eagerly at high priority. */
  priority?: boolean;
};

/** The player's photo filling its positioned parent (face kept at the top), else their initial on the slug's gradient. */
export const PlayerPhoto = ({ player, name, sizes, initialClassName, priority }: PlayerPhotoProps) =>
  player.photoUrl ? (
    <RemoteImage
      src={player.photoUrl}
      alt={name}
      fill
      sizes={sizes}
      loading={priority ? "eager" : undefined}
      fetchPriority={priority ? "high" : undefined}
      className="object-cover object-top"
    />
  ) : (
    <span
      className={cn("num absolute inset-0 grid place-items-center text-white", initialClassName)}
      style={{ background: slugGradient(player.slug) }}
    >
      {name[0]}
    </span>
  );
