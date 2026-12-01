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

  return {
    async request(method, path, body) {
      for (let attempt = 0; ; attempt++) {
        await limiter.acquire();
        const res = await f(`https://api.notion.com/v1${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${opts.token}`,
            "Content-Type": "application/json",
            "Notion-Version": "2022-06-28",
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        const text = await res.text();
        const data = text ? JSON.parse(text) : null;
        if (res.ok) return data;

        const retryable = res.status === 429 || res.status >= 500;
        if (!retryable || attempt >= maxRetries) throw new NotionError(res.status, data?.message ?? text);
        const retryAfter = Number(res.headers.get("retry-after"));
        await sleep(res.status === 429 && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
      }
    },
  };
}

export function notionHttpFromEnv(): NotionHttp {
  const token = process.env.NOTION_TOKEN;
  if (!token) throw new Error("NOTION_TOKEN is not set");
  return createNotionHttp({ token });
}
