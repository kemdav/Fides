import { unstable_rethrow } from "next/navigation";

// shown when a server action never answers, usually a dropped connection. the action may still have run
export const CONNECTION_LOST = "The request did not finish. Check your connection and try again.";

/** a server action call that answers with a failure, instead of throwing, when the connection drops */
export async function reach<T>(call: Promise<T>): Promise<T | { success: false; error: string }> {
  try {
    return await call;
  } catch (error) {
    // a redirect from the action is navigation, not a failure
    unstable_rethrow(error);
    return { success: false, error: CONNECTION_LOST };
  }
}
