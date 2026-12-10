import { diagnosticCode, logError, logWarn } from "./log.ts";

export type TrackedError = "render" | "route" | "action" | "proxy" | "smoke-test";

function sentryEndpoint(dsn: string): URL | null {
  const url = URL.parse(dsn);
  if (
    !url || url.protocol !== "https:" || url.port || url.password || url.search || url.hash ||
    !/^o\d+\.ingest(?:\.[a-z0-9-]+)?\.sentry\.io$/.test(url.hostname) ||
    !/^[a-f0-9]{32}$/i.test(url.username) || !/^\/\d+\/?$/.test(url.pathname)
  ) return null;

  const projectId = url.pathname.split("/")[1];
  const endpoint = new URL(`/api/${projectId}/envelope/`, url.origin);
  endpoint.searchParams.set("sentry_key", url.username);
  return endpoint;
}

export async function reportError(
  dsn: string | undefined,
  environment: string | undefined,
  source: TrackedError,
  error?: unknown,
): Promise<boolean> {
  const event = `next.error.${source}`;
  logError(event, error);
  if (!dsn) return false;
  const endpoint = sentryEndpoint(dsn);
  if (!endpoint || (environment !== "production" && environment !== "staging")) {
    logWarn("error-tracking.configuration-invalid");
    return false;
  }

  const eventId = crypto.randomUUID().replaceAll("-", "");
  const code = diagnosticCode(error);
  const tags = code ? { code } : undefined;
  const payload = {
    event_id: eventId,
    timestamp: new Date().toISOString(),
    platform: "javascript",
    level: "error",
    environment,
    message: event,
    fingerprint: code ? [event, code] : [event],
    tags,
  };

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-sentry-envelope" },
      body: [JSON.stringify({ event_id: eventId }), '{"type":"event"}', JSON.stringify(payload)].join("\n"),
      redirect: "error",
      signal: AbortSignal.timeout(1500),
    });
    await response.body?.cancel();
    if (response.ok) return true;
  } catch {
    // keep reporting failures out of the request error path and omit transport details
  }
  logWarn("error-tracking.delivery-failed");
  return false;
}
