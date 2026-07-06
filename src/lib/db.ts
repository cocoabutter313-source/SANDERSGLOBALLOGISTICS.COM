import { execSync } from "node:child_process";

/**
 * Execute a SQL statement via the team-db CLI and return parsed JSON results.
 * team-db must be on PATH (it's installed globally).
 */
export function query<T = Record<string, unknown>>(sql: string): T[] {
  const output = execSync(`team-db ${JSON.stringify(sql)}`, {
    encoding: "utf-8",
    maxBuffer: 10 * 1024 * 1024,
  });
  return JSON.parse(output.trim()) as T[];
}

/**
 * Generate a simple prefixed ID (e.g. load-001, disp-004)
 */
export function generateId(prefix: string): string {
  const tableMap: Record<string, string> = {
    load: "loads",
    car: "carriers",
    disp: "dispatches",
    st: "status_updates",
  };
  const table = tableMap[prefix];
  if (!table) return `${prefix}-${Date.now()}`;

  const rows = query<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM ${table} WHERE id LIKE '${prefix}-%'`
  );
  const count = (rows[0]?.cnt ?? 0) + 1;
  return `${prefix}-${String(count).padStart(3, "0")}`;
}

/** Escape a string value for SQL (wraps in quotes with proper escaping) */
export function sqlValue(val: unknown): string {
  if (val === null || val === undefined) return "NULL";
  if (typeof val === "number") return String(val);
  return JSON.stringify(String(val));
}