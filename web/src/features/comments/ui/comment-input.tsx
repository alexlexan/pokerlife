"use client";

import { useImperativeHandle, useState, type KeyboardEvent, type Ref } from "react";
import { useTranslations } from "next-intl";
import { signIn, useSession } from "next-auth/react";
import { Avatar } from "@/components/ui/avatar";
import { ViewerAvatar } from "@/entities/viewer";
import { cn } from "@/lib/utils";
import { useAddComment } from "../api/use-comments";
import { commentErrorKey } from "../model/comment-error";
import { useAutosize } from "../model/use-autosize";

export type CommentInputHandle = {
  focus: () => void;
  /** Replace the draft (e.g. «@Name ») and focus with caret at the end. */
  prefill: (text: string) => void;
};

type CommentInputProps = {
  postId: string;
  ref?: Ref<CommentInputHandle>;
  className?: string;
};

const MAX_HEIGHT = 96; // ~4 lines
const MAX_LENGTH = 1000;

const signInWithGoogle = () => void signIn("google");

/** The viewer's avatar, a growing textarea and «Опубликовать»; a guest gets a sign-in prompt in its place. */
export const CommentInput = ({ postId, ref, className }: CommentInputProps) => {
  const t = useTranslations("comments");
  const { data: session } = useSession();
  const add = useAddComment(postId);
  const [text, setText] = useState("");
  const { ref: areaRef, resize } = useAutosize(MAX_HEIGHT);

  useImperativeHandle(ref, () => ({
    focus: () => {
      if (!session) signInWithGoogle();
      else areaRef.current?.focus();
    },
    prefill: (value) => {
      if (!session) {
        signInWithGoogle();
        return;
      }
      setText(value);
      requestAnimationFrame(() => {
        const el = areaRef.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(value.length, value.length);
        resize();
      });
    },
  }));

  const trimmed = text.trim();
  const submit = () => {
    if (!trimmed || add.isPending) return;
    add.mutate(trimmed, {
      onSuccess: () => {
        setText("");
        requestAnimationFrame(resize);
      },
    });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation(); // arrows move the caret, not the modal's prev/next
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const user = session?.user;
  const error = add.error && t(commentErrorKey(add.error));

  return (
    <div className={cn("border-t border-ink/9 px-4 py-3", className)}>
      <div className="flex items-center gap-3">
        {user ? <ViewerAvatar className="size-8" /> : <Avatar name={t("anonymous")} className="size-8" />}
        {session ? (
          <textarea
            ref={areaRef}
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (add.error) add.reset();
              resize();
            }}
            onKeyDown={onKeyDown}
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            maxLength={MAX_LENGTH}
            className="min-w-0 flex-1 resize-none bg-transparent py-1.5 text-sm leading-5 outline-none placeholder:truncate placeholder:text-muted-foreground"
            style={{ maxHeight: MAX_HEIGHT }}
          />
        ) : (
          <button
            type="button"
            onClick={signInWithGoogle}
            className="min-w-0 flex-1 cursor-text truncate py-1.5 text-left text-sm text-muted-foreground"
          >
            {t("placeholder")}
          </button>
        )}
        <button
          type="button"
          onClick={session ? submit : signInWithGoogle}
          disabled={Boolean(session) && (!trimmed || add.isPending)}
          className="shrink-0 cursor-pointer text-sm font-semibold text-brand transition-opacity disabled:cursor-default disabled:opacity-40"
        >
          {t("publish")}
        </button>
      </div>
      {error && <p className="mt-1.5 pl-11 text-xs text-destructive">{error}</p>}
    </div>
  );
};
