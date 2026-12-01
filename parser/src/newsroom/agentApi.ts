/** Non-2xx from the API. `message` is the API's human text (`{ error, message }`), `code` its stable `error` code. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public code: string | null = null) {
    super(message);
  }
}

export interface AgentApi {
  get<T = unknown>(path: string): Promise<T>;
  post<T = unknown>(path: string, body: unknown): Promise<T>;
  patch<T = unknown>(path: string, body: unknown): Promise<T>;
  put<T = unknown>(path: string, body: unknown): Promise<T>;
  del<T = unknown>(path: string): Promise<T>;
}

export function createAgentApi(opts: { baseUrl: string; secret: string; fetchImpl?: typeof fetch }): AgentApi {
  if (!opts.secret) throw new Error("AGENT_SECRET is not set");
  const f = opts.fetchImpl ?? fetch;

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await f(`${opts.baseUrl}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-agent-secret": opts.secret },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    let data: any = null; // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      data = text ? JSON.parse(text) : null;
    } catch { /* non-JSON body */ }
    if (!res.ok) {
      const body = data && typeof data === "object" ? data : {};
      const code = typeof body.error === "string" && body.error ? body.error : null;
      const e = typeof body.message === "string" && body.message ? body.message : body.error;
      const msg = e === undefined || e === null || e === "" ? (text.slice(0, 200) || res.statusText) : typeof e === "string" ? e : JSON.stringify(e);
      throw new ApiError(res.status, msg, code);
    }
    return data as T;
  }

  return {
    get: (p) => call("GET", p),
    post: (p, b) => call("POST", p, b),
    patch: (p, b) => call("PATCH", p, b),
    put: (p, b) => call("PUT", p, b),
    del: (p) => call("DELETE", p),
  };
}

/**
 * Which agent secret the CLI sends. `NEWSROOM_ROLE=editor` (the orchestrator sets it for the proofreader run)
 * picks the narrow AGENT_EDIT_SECRET when it is configured; otherwise the full AGENT_SECRET. Never printed.
 */
export function agentSecretFromEnv(env: Record<string, string | undefined> = process.env): string {
  if (env.NEWSROOM_ROLE === "editor" && env.AGENT_EDIT_SECRET) return env.AGENT_EDIT_SECRET;
  return env.AGENT_SECRET ?? "";
}

/** From env, for the CLI. The secret is never printed. */
export function agentApiFromEnv(): AgentApi {
  return createAgentApi({ baseUrl: process.env.API_URL ?? "http://localhost:4000", secret: agentSecretFromEnv() });
}
