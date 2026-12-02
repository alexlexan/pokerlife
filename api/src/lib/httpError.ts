import type { Response } from "express";

/**
 * The one error format of the API: every non-2xx JSON body is `{ error, message }`.
 * `error` is a stable snake_case code clients may switch on; `message` is human text for logs and CLIs.
 */
export interface ErrorBody {
  error: string;
  message: string;
}

/** Throw from a handler (asyncHandler forwards it) — errorHandler answers with `{ error: code, message }`. */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function sendError(res: Response, status: number, code: string, message: string): void {
  const body: ErrorBody = { error: code, message };
  res.status(status).json(body);
}
