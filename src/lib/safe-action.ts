import "server-only";
import { unstable_rethrow } from "next/navigation";
import { logError } from "@/lib/log";

/** runs an action so an unexpected failure comes back as its normal result instead of breaking the screen */
export async function safely<T>(scope: string, fallback: T, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    // redirects and not found are thrown on purpose
    unstable_rethrow(error);
    logError(scope, error);
    return fallback;
  }
}
