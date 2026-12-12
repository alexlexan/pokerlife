#!/usr/bin/env node
// ops/agent-report.mjs <session-id> — a per-agent summary of one headless run, appended to its log by
// ops/run-newsroom.sh, ops/run-release.sh and ops/run-agent.sh (they start `claude -p` with --session-id).
// The run log holds only the orchestrator's final text, so «добавлен 5 из 8» or a refused command could be explained
// only by digging through ~/.claude/projects transcripts by hand (12.12). For every subagent of the session: its name
// (from «имя: …» in its task), type, model, time, number of tool calls, failed tool calls and permission denials (first
// lines of each), and the `stopped` / `errors` fields of its JSON report plus the end of its last message.
// Reads only the session's own transcript files; never fails the run (any problem → one line in the log).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const sid = process.argv[2];
const MAX_SAMPLES = 3;
const clip = (s, n) => {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const hhmm = (iso) => (iso ? new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) : "?");

function findSessionDir(id) {
  const root = join(homedir(), ".claude", "projects");
  if (!existsSync(root)) return null;
  for (const p of readdirSync(root)) {
    const dir = join(root, p, id);
    if (existsSync(join(root, p, `${id}.jsonl`)) || existsSync(dir)) return dir;
  }
  return null;
}

const textOf = (content) =>
  typeof content === "string" ? content : Array.isArray(content) ? content.map((c) => c?.text ?? "").join(" ") : "";

/** Lines of a transcript, each entry once (the files repeat some entries). */
function entries(file) {
  const seen = new Set();
  const out = [];
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    let d;
    try { d = JSON.parse(line); } catch { continue; }
    const key = d.uuid ?? line;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(d);
  }
  return out;
}

const DENIED = /permission|not allowed|denied|dontAsk|requires approval/i;
/** The auto-mode classifier asking to repeat a Chrome call: transient, the agent retries — counted, not listed. */
const RETRY = /Repeat the identical .* call once now/i;

/** The last ```json … ``` block (or bare {…}) of the agent's final message: its report. */
function reportOf(text) {
  const blocks = [...text.matchAll(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/g)].map((m) => m[1]);
  for (const b of blocks.reverse()) {
    try { return JSON.parse(b); } catch { /* next */ }
  }
  return null;
}

function summarize(file, meta) {
  const list = entries(file);
  let name = null, first = null, last = null, calls = 0, retries = 0, lastText = "";
  const uses = new Map();
  const errors = new Set(), denials = new Set();
  for (const d of list) {
    if (d.timestamp) { first ??= d.timestamp; last = d.timestamp; }
    const c = d.message?.content;
    if (!name && d.type === "user") name = (textOf(c).match(/имя:\s*([\w-]+)/) ?? [])[1] ?? null;
    if (!Array.isArray(c)) continue;
    for (const x of c) {
      if (x.type === "tool_use") { calls++; uses.set(x.id, x); }
      if (x.type === "text" && d.message?.role === "assistant" && x.text.trim()) lastText = x.text;
      if (x.type === "tool_result" && x.is_error) {
        const u = uses.get(x.tool_use_id);
        const what = clip(u?.input?.command ?? u?.input?.url ?? u?.name ?? "?", 90);
        const msg = clip(textOf(x.content), 160);
        if (RETRY.test(msg)) { retries++; continue; }
        (DENIED.test(msg) ? denials : errors).add(`${what} → ${msg}`);
      }
    }
  }
  const rep = reportOf(lastText);
  return {
    name: name ?? meta?.description ?? "?", type: meta?.agentType ?? "?", model: meta?.model ?? "", first, last, calls, retries,
    errors: [...errors], denials: [...denials], rep, lastText,
  };
}

function main() {
  if (!sid) return "agent report: no session id";
  const dir = findSessionDir(sid);
  const subDir = dir && join(dir, "subagents");
  if (!subDir || !existsSync(subDir)) return `agent report: no subagent transcripts for session ${sid}`;
  const files = readdirSync(subDir).filter((f) => f.endsWith(".jsonl"));
  const rows = files.map((f) => {
    const metaFile = join(subDir, f.replace(/\.jsonl$/, ".meta.json"));
    let meta = null;
    try { meta = JSON.parse(readFileSync(metaFile, "utf8")); } catch { /* no meta */ }
    return summarize(join(subDir, f), meta);
  }).sort((a, b) => String(a.first).localeCompare(String(b.first)));

  const out = [`## Агенты сессии ${sid} (${rows.length})`];
  for (const r of rows) {
    const min = r.first && r.last ? Math.round((Date.parse(r.last) - Date.parse(r.first)) / 60000) : "?";
    const flags = [
      r.errors.length && `ошибок ${r.errors.length}`, r.denials.length && `отказов ${r.denials.length}`, r.retries && `повторов Chrome ${r.retries}`,
    ].filter(Boolean).join(", ");
    out.push(`- ${r.name} [${r.type}${r.model ? `, ${r.model}` : ""}] ${hhmm(r.first)}–${hhmm(r.last)} (${min} мин), вызовов ${r.calls}${flags ? `, ${flags}` : ""}`);
    if (r.rep?.stopped) out.push(`  stopped: ${clip(r.rep.stopped, 300)}`);
    if (Array.isArray(r.rep?.errors) && r.rep.errors.length) out.push(`  errors: ${clip(r.rep.errors.join(" | "), 400)}`);
    for (const d of r.denials.slice(0, MAX_SAMPLES)) out.push(`  отказ: ${d}`);
    for (const e of r.errors.slice(0, MAX_SAMPLES)) out.push(`  ошибка: ${e}`);
    if (!r.rep) out.push(`  конец: ${clip(r.lastText.slice(-300), 300) || "(нет текста)"}`);
  }
  return out.join("\n");
}

try {
  console.log(main());
} catch (e) {
  console.log(`agent report failed: ${clip(e?.message ?? e, 200)}`);
}
