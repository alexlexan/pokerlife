import { apiBase } from "./api-url";

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }

  return res.json() as Promise<T>;
}

export async function authApiFetch<T>(
  path: string,
  token: string,
  options?: RequestInit,
): Promise<T> {
  return apiFetch<T>(path, {
    ...options,
    headers: {
      ...options?.headers,
      Authorization: `Bearer ${token}`,
    },
  });
}

/** Non-2xx response carrying the HTTP status and the API's `{ error, message, details }` body (code, human text, extra data), if any. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string | null,
    public apiMessage: string | null = null,
    public details: Record<string, unknown> | null = null,
  ) {
    super(`API error: ${status}${code ? ` ${code}` : ""}${apiMessage ? ` — ${apiMessage}` : ""}`);
    this.name = "ApiError";
  }
}

/** Like `apiFetch`, but throws `ApiError` with the parsed error code; optional bearer token. */
export async function apiFetchWithError<T>(path: string, token?: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${apiBase()}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });

  if (!res.ok) {
    let code: string | null = null;
    let message: string | null = null;
    let details: Record<string, unknown> | null = null;
    try {
      const body = (await res.json()) as { error?: unknown; message?: unknown; details?: unknown };
      if (typeof body?.error === "string") code = body.error;
      if (typeof body?.message === "string") message = body.message;
      const d = body?.details;
      if (typeof d === "object" && d !== null && !Array.isArray(d)) details = d as Record<string, unknown>;
    } catch {
      // non-JSON body
    }
    throw new ApiError(res.status, code, message, details);
  }

  return res.json() as Promise<T>;
}
