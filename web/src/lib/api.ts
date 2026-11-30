const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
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

/** Non-2xx response carrying the HTTP status and the API's `{ error }` code, if any. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string | null,
  ) {
    super(`API error: ${status}${code ? ` ${code}` : ""}`);
    this.name = "ApiError";
  }
}

/** Like `apiFetch`, but throws `ApiError` with the parsed error code; optional bearer token. */
export async function apiFetchWithError<T>(path: string, token?: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });

  if (!res.ok) {
    let code: string | null = null;
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body?.error === "string") code = body.error;
    } catch {
      // non-JSON body
    }
    throw new ApiError(res.status, code);
  }

  return res.json() as Promise<T>;
}
