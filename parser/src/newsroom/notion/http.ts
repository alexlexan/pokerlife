import { Limiter, createFileLimiter } from "./limiter";

export class NotionError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface NotionHttp {
  request<T = any>(method: string, path: string, body?: unknown): Promise<T>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export function createNotionHttp(opts: {
  token: string;
  fetchImpl?: typeof fetch;
  limiter?: Limiter;
  sleep?: (ms: number) => Promise<void>;
  maxRetries?: number;
}): NotionHttp {
  const f = opts.fetchImpl ?? fetch;
  const limiter = opts.limiter ?? createFileLimiter({});
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const maxRetries = opts.maxRetries ?? 5;

  // Blind retries of non-idempotent writes could duplicate pages/blocks; only 429 (request was refused) is safe to retry.
  const isUnsafeToRetry = (method: string, path: string) =>
    (method === "POST" && !path.endsWith("/query")) || (method === "PATCH" && path.endsWith("/children"));

  return {
    async request(method, path, body) {
      const unsafe = isUnsafeToRetry(method, path);
      for (let attempt = 0; ; attempt++) {
        await limiter.acquire();
        let res: Response;
        try {
          res = await f(`https://api.notion.com/v1${path}`, {
            method,
            headers: {
              Authorization: `Bearer ${opts.token}`,
              "Content-Type": "application/json",
              "Notion-Version": "2022-06-28",
            },
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          });
        } catch (e) {
          // network failure (ECONNRESET, "fetch failed", ...)
          if (unsafe || attempt >= maxRetries) throw new NotionError(0, e instanceof Error ? e.message : String(e));
          await sleep(1000 * 2 ** attempt);
          continue;
        }
        const text = await res.text();
        let data: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
        try {
          data = text ? JSON.parse(text) : null;
        } catch { /* non-JSON (HTML error page) */ }
        if (res.ok) return data;

        const retryable = res.status === 429 || (!unsafe && (res.status === 409 || res.status >= 500));
        if (!retryable || attempt >= maxRetries) throw new NotionError(res.status, data?.message ?? text);
        const retryAfter = Number(res.headers.get("retry-after"));
        await sleep(res.status === 429 && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
      }
    },
  };
}

/** Transient Notion failure: network (status 0), 409 conflict or 5xx. */
export const isTransientNotionError = (e: unknown) =>
  e instanceof NotionError && (e.status === 0 || e.status === 409 || e.status >= 500);

/**
 * Re-runs `fn` on a transient Notion error (same backoff as `request`). For multi-call writes that `request` itself
 * will not retry (appends): the caller accepts that a retry may repeat a part that already went through.
 */
export async function retryTransient<T>(fn: () => Promise<T>, opts: { tries?: number; sleep?: (ms: number) => Promise<void> } = {}): Promise<T> {
  const tries = opts.tries ?? 3;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (!isTransientNotionError(e) || attempt + 1 >= tries) throw e;
      await sleep(1000 * 2 ** attempt);
    }
  }
}

export function notionHttpFromEnv(): NotionHttp {
  const token = process.env.NOTION_TOKEN;
  if (!token) throw new Error("NOTION_TOKEN is not set");
  return createNotionHttp({ token });
}
