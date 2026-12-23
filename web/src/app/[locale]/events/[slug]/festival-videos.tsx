type FestivalVideosProps = {
  /** YouTube video ids, in the order to show */
  ids: string[];
  /** accessible name of the n-th player */
  title: (n: number) => string;
};

/** Our YouTube videos about the series. `loading="lazy"`: nothing is fetched while the tab is hidden. */
export const FestivalVideos = ({ ids, title }: FestivalVideosProps) => (
  <div className="grid gap-4 md:grid-cols-2">
    {ids.map((id, i) => (
      <div key={id} className="relative aspect-video overflow-hidden rounded-tile border border-ink/9 bg-black">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}`}
          title={title(i + 1)}
          loading="lazy"
          allow="fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full border-0"
        />
      </div>
    ))}
  </div>
);
