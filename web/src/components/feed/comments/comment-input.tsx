"use client";

import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import { Avatar } from "@/components/ui/avatar";
import { useAddComment } from "@/hooks/use-comments";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

export interface CommentInputHandle {
  focus: () => void;
  /** Replace the draft (e.g. «@Name ») and focus with caret at the end. */
  prefill: (text: string) => void;
}

const ERROR_CODES = ["empty", "too_long", "links", "blocked", "mention", "daily_limit", "duplicate", "banned", "rate_limited"] as const;
type ErrorCode = (typeof ERROR_CODES)[number];
const MAX_HEIGHT = 96; // ~4 lines

interface Props {
  postId: string;
  ref?: Ref<CommentInputHandle>;
  className?: string;
}

export function CommentInput({ postId, ref, className }: Props) {
  const t = useTranslations("comments");
  const { data: session } = useSession();
  const add = useAddComment(postId);
  const [text, setText] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);

  const resize = () => {
    const el = area.current;
    if (!el) return;
    // Empty: back to the one-row height (a wrapped placeholder would otherwise count in scrollHeight).
    if (!el.value) {
      el.style.height = "";
      return;
    }
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  };

  useImperativeHandle(ref, () => ({
    focus: () => {
      if (!session) signIn("google");
      else area.current?.focus();
    },
    prefill: (value) => {
      if (!session) {
        signIn("google");
        return;
      }
      setText(value);
      requestAnimationFrame(() => {
        const el = area.current;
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

  let error: string | null = null;
  if (add.error) {
    const err = add.error;
    if (err instanceof ApiError && err.status === 401) error = t("signInToComment");
    else if (err instanceof ApiError && ERROR_CODES.includes(err.code as ErrorCode))
      error = t(`errors.${err.code as ErrorCode}`);
    else error = t("errors.generic");
  }

  const user = session?.user;
  const userName = user?.name ?? t("anonymous");

  return (
    <div className={cn("border-t border-ink/9 px-4 py-3", className)}>
      <div className="flex items-center gap-3">
        <Avatar src={user?.image} name={userName} className="size-8" />
        {session ? (
          <textarea
            ref={area}
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (add.error) add.reset();
              resize();
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            maxLength={1000}
            className="min-w-0 flex-1 resize-none bg-transparent py-1.5 text-sm leading-5 outline-none placeholder:truncate placeholder:text-muted-foreground"
            style={{ maxHeight: MAX_HEIGHT }}
          />
        ) : (
          <button
            type="button"
            onClick={() => signIn("google")}
            className="min-w-0 flex-1 cursor-text truncate py-1.5 text-left text-sm text-muted-foreground"
          >
            {t("placeholder")}
          </button>
        )}
        <button
          type="button"
          onClick={session ? submit : () => signIn("google")}
          disabled={Boolean(session) && (!trimmed || add.isPending)}
          className="shrink-0 cursor-pointer text-sm font-semibold text-brand transition-opacity disabled:cursor-default disabled:opacity-40"
        >
          {t("publish")}
        </button>
      </div>
      {error && <p className="mt-1.5 pl-11 text-xs text-destructive">{error}</p>}
    </div>
  );
}
