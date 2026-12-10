export function markCustomerDashboardSignup(slug: string): void {
  try {
    window.localStorage.setItem(`fides:customer-dashboard-signup:${slug}`, "pending");
  } catch {
    // This optional marker must not interrupt registration.
  }
}

export function consumeCustomerDashboardSignup(slug: string): boolean {
  const signupKey = `fides:customer-dashboard-signup:${slug}`;
  const progressKey = `fides:tutorial:customer-dashboard:${slug}`;

  try {
    const isNewSignup = window.localStorage.getItem(signupKey) === "pending";
    window.localStorage.removeItem(signupKey);
    if (!isNewSignup) return false;

    const progress = window.localStorage.getItem(progressKey);
    return progress !== "completed" && progress !== "dismissed";
  } catch {
    return false;
  }
}
