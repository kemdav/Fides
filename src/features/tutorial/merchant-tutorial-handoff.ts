const handoffKey = "fides:tutorial:merchant_dashboard:handoff";
type Handoff = "published" | "deferred";

export function markMerchantTutorialHandoff(workspace: string, handoff: Handoff): void {
  try {
    window.sessionStorage.setItem(handoffKey, handoff === "published" ? workspace : `deferred:${workspace}`);
  } catch {
    // published workspaces can also start from the overview's setup state
  }
}

export function consumeMerchantTutorialHandoff(workspace: string): Handoff | null {
  try {
    const value = window.sessionStorage.getItem(handoffKey);
    const handoff = value === workspace ? "published" : value === `deferred:${workspace}` ? "deferred" : null;
    if (handoff) window.sessionStorage.removeItem(handoffKey);
    return handoff;
  } catch {
    return null;
  }
}
