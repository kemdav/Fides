"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { TutorialProvider } from "./tutorial-provider";
import { customerDashboardTutorialSteps } from "./customer-dashboard-steps";
import { consumeCustomerDashboardSignup } from "./customer-dashboard-storage";

export function CustomerDashboardTutorial({ slug, children }: {
  slug: string;
  children: ReactNode;
}): JSX.Element {
  const pathname = usePathname();
  const dashboardPath = `/${encodeURIComponent(slug)}/customer/dashboard`;
  const checkedDashboard = useRef(false);
  const [autoStart, setAutoStart] = useState(false);
  const steps = useMemo(() => customerDashboardTutorialSteps(slug), [slug]);

  useEffect(() => {
    if (pathname !== dashboardPath || checkedDashboard.current) return;
    checkedDashboard.current = true;
    setAutoStart(consumeCustomerDashboardSignup(slug));
  }, [dashboardPath, pathname, slug]);

  return (
    <TutorialProvider
      key={slug}
      surface="customer-dashboard"
      workspace={slug}
      steps={steps}
      autoStart={autoStart}
      welcome={{
        title: "Welcome to Your Customer Dashboard",
        description: "Take a short tour to find appointment booking, upcoming visits, receipts, and your account.",
      }}
      completionDescription="You can replay this guided tour anytime from My Account."
    >
      {children}
    </TutorialProvider>
  );
}
