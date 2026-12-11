import type { AnyPost, Post } from "@/types/api";
import type { PostView } from "@/entities/post";
import type { RefObject } from "react";
import type { CommentInputHandle, CommentsQuery } from "@/features/comments";
import type { ModalNav } from "../model/use-modal-nav";

/** What both layouts of an opened post render (PostSheet decides which one). */
export type PostSheetProps = ModalNav & {
  /** The full post once loaded, else the card's summary from the list it was opened from. */
  post: AnyPost;
  full: Post | undefined;
  view: PostView;
  comments: CommentsQuery;
  inputRef: RefObject<CommentInputHandle | null>;
  /** Focus the comment input (the comment icon). */
  onComment: () => void;
  /** Start a reply «@Name ». */
  onReply: (name: string) => void;
  /** Comments count: the loaded thread's total, else the post's counter. */
  total: number;
  /** «12 декабря». */
  date: string;
};
