export class ApiError extends Error {
  constructor(public status: number, message: string) {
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
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) throw new ApiError(res.status, (data && data.error) || text || res.statusText);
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

/** From env, for the CLI. The secret is never printed. */
export function agentApiFromEnv(): AgentApi {
  return createAgentApi({ baseUrl: process.env.API_URL ?? "http://localhost:4000", secret: process.env.AGENT_SECRET ?? "" });
}
