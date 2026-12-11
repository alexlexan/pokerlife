import { ApiError } from "@/lib/api";

/** API rejection codes of POST /posts/:id/comments that have their own message (comments.errors.*). */
const ERROR_CODES = ["empty", "too_long", "links", "blocked", "mention", "daily_limit", "duplicate", "banned", "rate_limited"] as const;
type ErrorCode = (typeof ERROR_CODES)[number];

const isErrorCode = (code: string | null): code is ErrorCode => ERROR_CODES.includes(code as ErrorCode);

/** Message key (in the "comments" namespace) for a failed comment. */
export const commentErrorKey = (err: Error): string => {
  if (err instanceof ApiError && err.status === 401) return "signInToComment";
  if (err instanceof ApiError && isErrorCode(err.code)) return `errors.${err.code}`;
  return "errors.generic";
};
