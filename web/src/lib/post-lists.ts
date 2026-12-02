/**
 * The lists a post modal was opened from (feed, player grid, festival news, stream posts), so prev/next
 * walks the list the reader came from. Keyed by list, most recently opened first; a slug found in no
 * list (direct visit, or a link inside another post) simply has no neighbours.
 */
export interface ListedPost {
  slug: string;
}

export interface PostListEntry<T extends ListedPost> {
  posts: readonly T[];
  /** Called when prev/next gets close to the end of a paginated list (the feed loads its next page). */
  onNearEnd?: () => void;
}

export interface PostListHit<T extends ListedPost> {
  post: T;
  prev?: T;
  next?: T;
  /** True when the reader is within `nearEnd` posts of the list's end. */
  nearEnd: boolean;
  onNearEnd?: () => void;
}

/** Lists remembered for Back/Forward into an earlier modal; older ones are dropped. */
export const MAX_LISTS = 8;
const NEAR_END = 5;

export class PostLists<T extends ListedPost> {
  /** Insertion order = recency: the last key is the most recently opened list. */
  private lists = new Map<string, PostListEntry<T>>();
  private listeners = new Set<() => void>();
  private version = 0;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getVersion = () => this.version;

  private emit() {
    this.version++;
    for (const l of this.listeners) l();
  }

  /** Keep a list current (new page loaded, likes) without changing which list is the most recent. */
  update(key: string, entry: PostListEntry<T>) {
    if (!this.lists.has(key)) return;
    this.lists.set(key, entry);
    this.emit();
  }

  /** The reader opened a post from this list: it becomes the most recent one. */
  open(key: string, entry: PostListEntry<T>) {
    this.lists.delete(key);
    this.lists.set(key, entry);
    while (this.lists.size > MAX_LISTS) this.lists.delete(this.lists.keys().next().value as string);
    this.emit();
  }

  /** The post and its neighbours in the most recent list that holds it. */
  find(slug: string): PostListHit<T> | null {
    const entries = [...this.lists.values()].reverse();
    for (const { posts, onNearEnd } of entries) {
      const i = posts.findIndex((p) => p.slug === slug);
      if (i < 0) continue;
      return {
        post: posts[i],
        prev: i > 0 ? posts[i - 1] : undefined,
        next: i < posts.length - 1 ? posts[i + 1] : undefined,
        nearEnd: i >= posts.length - NEAR_END,
        onNearEnd,
      };
    }
    return null;
  }
}
