"use client";

import { useEffect, useState } from "react";
import { loadSwitcherAction } from "@/app/actions/branches";
import type { SwitcherState } from "@/features/branches/service";

const EMPTY: SwitcherState = { tenantId: null, manage: false, branches: [], selectedId: null };

export function useBranchNav(slug: string): [SwitcherState, (selectedId: string) => void] {
  const [state, setState] = useState<SwitcherState>(EMPTY);

  useEffect(() => {
    let live = true;
    void loadSwitcherAction(slug).then((result) => {
      if (live && result.ok) setState(result.value);
    });
    return () => {
      live = false;
    };
  }, [slug]);

  return [state, (selectedId) => setState((current) => ({ ...current, selectedId }))];
}
