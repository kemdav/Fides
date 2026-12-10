import type { Instrumentation } from "next";

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const { assertProductionStartupEnv } = await import("./lib/env.ts");
    assertProductionStartupEnv();
  }
}

export const onRequestError: Instrumentation.onRequestError = async (error, _request, context): Promise<void> => {
  if (process.env.NODE_ENV !== "production") return;
  const { getErrorTrackingEnv } = await import("./lib/env.ts");
  const { reportError } = await import("./lib/error-tracking.ts");
  const { dsn, environment } = getErrorTrackingEnv();
  await reportError(dsn, environment, context.routeType, error);
};
