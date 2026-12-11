"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { JSX, ReactNode } from "react";
import type { WorkspaceRole } from "@/lib/merchant/workspace-roles";
import { merchantTutorialSteps } from "./merchant-steps";
import { TutorialProvider } from "./tutorial-provider";

const RoleContext = createContext<((role: WorkspaceRole | undefined) => void) | null>(null);
const ReadyContext = createContext<((ready: boolean) => void) | null>(null);

export function MerchantTutorial({ workspace, published, children }: { workspace: string; published: boolean; children: ReactNode }): JSX.Element {
  const [role, setRole] = useState<WorkspaceRole>();
  const [dashboardReady, setDashboardReady] = useState(false);
  const steps = useMemo(() => role ? merchantTutorialSteps(workspace, role) : [], [workspace, role]);
  const isManager = role === "owner" || role === "admin";
  const welcomeDescription = isManager
    ? "Take a short interactive tour to find the key controls for bookings, services, staff, and studio settings."
    : role === "receptionist"
      ? "Take a short interactive tour to find daily bookings, walk-ins, and the workspace tools you use most."
      : "Take a short interactive tour to find your daily schedule and appointments.";

  return (
    <RoleContext.Provider value={setRole}>
      <TutorialProvider
        key={workspace}
        surface="merchant_dashboard"
        workspace={workspace}
        steps={steps}
        autoStart={published || dashboardReady}
        welcome={{
          title: "Welcome to Your Studio Workspace",
          description: welcomeDescription,
        }}
      >
        <ReadyContext.Provider value={setDashboardReady}>{children}</ReadyContext.Provider>
      </TutorialProvider>
    </RoleContext.Provider>
  );
}

export function MerchantTutorialReady(): null {
  const setReady = useContext(ReadyContext);
  useEffect(() => {
    setReady?.(true);
    return () => setReady?.(false);
  }, [setReady]);
  return null;
}

export function useMerchantTutorial(role: WorkspaceRole | undefined): void {
  const setRole = useContext(RoleContext);
  useEffect(() => { setRole?.(role); }, [role, setRole]);
}
