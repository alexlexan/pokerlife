export const CommentsSkeleton = () => (
  <ul className="flex flex-col gap-4">
    {Array.from({ length: 3 }).map((_, i) => (
      <li key={i} className="flex gap-3">
        <span className="size-8 shrink-0 animate-pulse rounded-full bg-surface-2" />
        <span className="h-8 flex-1 animate-pulse rounded-lg bg-surface-2" />
      </li>
    ))}
  </ul>
);
