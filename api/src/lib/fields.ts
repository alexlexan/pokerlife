// api/src/lib/fields.ts
import { mediaUrlError } from "./mediaHosts";
import { isKnownCurrency } from "./fx";

export type EnumKind = { enum: readonly string[] };
/**
 * "mediaUrl": a string that must be an https URL on our media CDN (see mediaHosts.ts).
 * "currency": an ISO 4217 code from the FX table (lib/fx.ts), trimmed and upper-cased ("eur " → "EUR").
 */
export type Kind = "string" | "number" | "int" | "bool" | "date" | "strings" | "mediaUrl" | "currency" | EnumKind;

// A date, or a date-time WITH a zone: a bare "2026-12-03T12:00" would be read in the server's own timezone.
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2}))?$/;

export function oneOf<T extends readonly string[]>(values: T): { enum: T } {
  return { enum: values };
}

/**
 * Whitelist + type-check a JSON body for the agent API.
 * undefined → skipped (leave as is), null → null (clear, unless listed in nonNull → error), strings[] null → [].
 */
export function parseFields(
  body: Record<string, unknown>,
  spec: Record<string, Kind>,
  nonNull: readonly string[] = [],
): { data: Record<string, unknown> } | { error: string } {
  const data: Record<string, unknown> = {};
  for (const [key, kind] of Object.entries(spec)) {
    const value = body[key];
    if (value === undefined) continue;
    if (value === null) {
      if (nonNull.includes(key)) return { error: `${key} cannot be null` };
      data[key] = kind === "strings" ? [] : null;
      continue;
    }
    if (typeof kind === "object") {
      if (typeof value !== "string" || !kind.enum.includes(value)) {
        return { error: `${key} must be one of ${kind.enum.join(", ")}` };
      }
      data[key] = value;
      continue;
    }
    switch (kind) {
      case "string":
        if (typeof value !== "string") return { error: `${key} must be a string` };
        data[key] = value;
        break;
      case "mediaUrl": {
        if (typeof value !== "string") return { error: `${key} must be a string` };
        const err = mediaUrlError(key, value);
        if (err) return { error: err };
        data[key] = value;
        break;
      }
      case "currency": {
        const code = typeof value === "string" ? value.trim().toUpperCase() : null;
        if (code === null || !/^[A-Z]{3}$/.test(code)) {
          return { error: `${key} must be a 3-letter ISO currency code like "USD" or "EUR", got ${JSON.stringify(value)}` };
        }
        if (!isKnownCurrency(code)) {
          return { error: `${key} must be a 3-letter ISO currency code with a known FX rate (lib/fx.ts); ${code} is not in the table` };
        }
        data[key] = code;
        break;
      }
      case "number":
        if (typeof value !== "number" || !Number.isFinite(value)) return { error: `${key} must be a number` };
        data[key] = value;
        break;
      case "int":
        if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 2147483647) {
          return { error: `${key} must be a non-negative integer` };
        }
        data[key] = value;
        break;
      case "bool":
        if (typeof value !== "boolean") return { error: `${key} must be a boolean` };
        data[key] = value;
        break;
      case "date": {
        const d = typeof value === "string" && ISO_DATE.test(value) ? new Date(value) : null;
        if (!d || Number.isNaN(d.getTime())) return { error: `${key} must be an ISO date` };
        data[key] = d;
        break;
      }
      case "strings":
        if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
          return { error: `${key} must be an array of strings` };
        }
        data[key] = value;
        break;
    }
  }
  return { data };
}
