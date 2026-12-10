/** Liveness probe used by hosting health checks. */
export function GET(): Response {
  return Response.json({
    status: "ok",
    service: "fides",
    timestamp: new Date().toISOString(),
  }, { headers: { "Cache-Control": "no-store" } });
}
