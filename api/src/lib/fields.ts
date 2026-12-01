// api/src/lib/fields.ts
export type EnumKind = { enum: readonly string[] };
export type Kind = "string" | "number" | "int" | "bool" | "date" | "strings" | EnumKind;

export function oneOf<T extends readonly string[]>(values: T): { enum: T } {
  return { enum: values };
}

/**
 * Whitelist + type-check a JSON body for the agent API.
 * undefined → skipped (leave as is), null → null (clear), strings[] null → [].
 */
export function parseFields(
  body: Record<string, unknown>,
  spec: Record<string, Kind>,
): { data: Record<string, unknown> } | { error: string } {
  const data: Record<string, unknown> = {};
  for (const [key, kind] of Object.entries(spec)) {
    const value = body[key];
    if (value === undefined) continue;
    if (value === null) {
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
      case "number":
        if (typeof value !== "number" || !Number.isFinite(value)) return { error: `${key} must be a number` };
        data[key] = value;
        break;
      case "int":
        if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
          return { error: `${key} must be a non-negative integer` };
        }
        data[key] = value;
        break;
      case "bool":
        if (typeof value !== "boolean") return { error: `${key} must be a boolean` };
        data[key] = value;
        break;
      case "date": {
        const d = typeof value === "string" ? new Date(value) : null;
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
