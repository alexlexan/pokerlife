import { Play } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { RemoteImage } from "@/components/ui/remote-image";

export type CardAuthor = { name: string; photoUrl: string | null };

type AuthorCoverProps = {
  author: CardAuthor;
  playBadge: boolean;
};

/** Video without a still: the author's photo blurred as the backdrop, their avatar in the middle. */
export const AuthorCover = ({ author, playBadge }: AuthorCoverProps) => (
  <span aria-hidden className="absolute inset-0 overflow-hidden bg-surface-2">
    {author.photoUrl && (
      <RemoteImage
        src={author.photoUrl}
        alt=""
        fill
        sizes="200px"
        className="scale-125 object-cover blur-[24px] brightness-[0.6]"
      />
    )}
    <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
      <Avatar
        src={author.photoUrl}
        name={author.name}
        className="size-12 shadow-[0_0_0_2px_rgb(255_255_255/0.85)] md:size-16"
      />
      {playBadge && (
        <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white md:size-7">
          <Play className="ml-px size-3 fill-white md:size-3.5" />
        </span>
      )}
    </span>
  </span>
);
