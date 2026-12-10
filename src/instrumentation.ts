export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const { assertProductionStartupEnv } = await import("./lib/env.ts");
    assertProductionStartupEnv();
  }
}
