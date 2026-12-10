export const STATUSES = ["Present", "Absent", "Late"] as const;
export type Status = (typeof STATUSES)[number];

export const cleanText = (value: unknown, max = 200): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export const isStatus = (value: unknown): value is Status =>
  typeof value === "string" && (STATUSES as readonly string[]).includes(value);

export const isDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value + "T00:00:00Z"));

export const jsonError = (message: string, status: number) =>
  Response.json({ error: message }, { status });
