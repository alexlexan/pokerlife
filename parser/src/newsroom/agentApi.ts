import { sliceSafe } from "./text";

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

/** Who makes the writes and why (`--agent` / `--note`): the API logs them on every agent write (requestLog.ts). */
export interface AgentAudit { agent?: string; note?: string }

/** The API keeps at most this many characters of a header text (requestLog.ts MAX_HEADER_TEXT). */
const AUDIT_TEXT_MAX = 120;

/** Header values must be ASCII (fetch rejects others): URI-encoded; the text is capped before encoding. */
function auditHeaders(audit: AgentAudit | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  const put = (name: string, v: string | undefined) => {
    const clean = (v ?? "").replace(/\s+/g, " ").trim();
    if (clean) out[name] = encodeURIComponent(sliceSafe(clean, AUDIT_TEXT_MAX));
  };
  put("x-agent-name", audit?.agent);
  put("x-agent-note", audit?.note);
  return out;
}

export function createAgentApi(opts: { baseUrl: string; secret: string; fetchImpl?: typeof fetch; audit?: AgentAudit }): AgentApi {
  if (!opts.secret) throw new Error("AGENT_SECRET is not set");
  const f = opts.fetchImpl ?? fetch;
  const audit = auditHeaders(opts.audit);

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await f(`${opts.baseUrl}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-agent-secret": opts.secret, ...(method === "GET" ? {} : audit) },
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
 * Which agent secret the CLI sends. nr-admin (`NEWSROOM_OPERATOR=1`, set by runCli(true)) sends AGENT_ADMIN_SECRET
 * when it is configured — the API's operator-only routes need it. `NEWSROOM_ROLE=editor` (the orchestrator sets it
 * for the proofreader run) picks the narrow AGENT_EDIT_SECRET when it is configured; otherwise the full AGENT_SECRET.
 * Never printed.
 */
export function agentSecretFromEnv(env: Record<string, string | undefined> = process.env): string {
  if (env.NEWSROOM_OPERATOR === "1" && env.AGENT_ADMIN_SECRET) return env.AGENT_ADMIN_SECRET;
  if (env.NEWSROOM_ROLE === "editor" && env.AGENT_EDIT_SECRET) return env.AGENT_EDIT_SECRET;
  return env.AGENT_SECRET ?? "";
}

const apiUrlFromEnv = () => process.env.API_URL ?? "http://localhost:4000";
/** The API of this machine, with its own local database. */
export const isLocalApi = () => ["localhost", "127.0.0.1", "[::1]"].includes(new URL(apiUrlFromEnv()).hostname);

/** From env, for the CLI. The secret is never printed. */
export function agentApiFromEnv(audit?: AgentAudit): AgentApi {
  return createAgentApi({ baseUrl: apiUrlFromEnv(), secret: agentSecretFromEnv(), audit });
}
