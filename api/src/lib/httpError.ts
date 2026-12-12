import type { Response } from "express";

/**
 * The one error format of the API: every non-2xx JSON body is `{ error, message }`.
 * `error` is a stable snake_case code clients may switch on; `message` is human text for logs and CLIs.
 */
export interface ErrorBody {
  error: string;
  message: string;
  /** Machine-readable extras (e.g. why a purchase is refused); absent when there are none. */
  details?: Record<string, unknown>;
}

/** Throw from a handler (asyncHandler forwards it) — errorHandler answers with `{ error: code, message }`. */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function sendError(res: Response, status: number, code: string, message: string, details?: Record<string, unknown>): void {
  const body: ErrorBody = details ? { error: code, message, details } : { error: code, message };
  res.status(status).json(body);
}
