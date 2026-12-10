const diagnosticCodes = new Set([
  "22001", "23502", "23503", "23505", "23514", "40001", "42501",
  "P0001", "PGRST116", "PGRST202",
  "EAUTH", "ECONNECTION", "ECONNREFUSED", "EDNS", "ENOENT", "ESOCKET", "ETIMEDOUT",
]);

export function diagnosticCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  try {
    const code: unknown = Object.getOwnPropertyDescriptor(error, "code")?.value;
    return typeof code === "string" && diagnosticCodes.has(code) ? code : undefined;
  } catch {
    return undefined;
  }
}

// event names are defined by the caller's code. never pass request data as an event name.
function write(level: "info" | "warn" | "error", event: string, error?: unknown): void {
  console[level](JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    code: diagnosticCode(error),
  }));
}

export function logInfo(event: string): void {
  write("info", event);
}

export function logWarn(event: string, error?: unknown): void {
  write("warn", event, error);
}

export function logError(event: string, error?: unknown): void {
  write("error", event, error);
}
