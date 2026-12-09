"use client";

import * as React from "react";
import type { WebsiteSetupFields, WebsiteSetupMeta } from "@/features/website-setup/model";
import { useTenant } from "@/providers/tenant-provider";
import { getInitials } from "@/lib/utils";
import { HEX_COLOR_REGEX } from "@/lib/validations/website-settings";
import { loadSetupDraft, saveSetupDraft } from "./draft-storage";
import { createSetupData, type SetupDraft, type SetupStep } from "./setup-data";

export type UseWebsiteDraftOptions = {
  initialFields?: Partial<WebsiteSetupFields>;
  initialMeta?: WebsiteSetupMeta;
  onSaveDraft?: (snapshot: SetupDraft) => Promise<void>;
};

export function useWebsiteDraft(userId: string, entryStep?: SetupStep, options?: UseWebsiteDraftOptions) {
  const tenant = useTenant();
  const storageKey = `${tenant.id}:${userId}`;
  const hasServerBootstrap = options?.initialFields !== undefined;
  const initialStep = React.useRef(entryStep);

  const [initialSnapshot] = React.useState<SetupDraft>(() => {
    const fallbackFields: Partial<WebsiteSetupFields> = {
      businessName: tenant.businessName,
      logoInitials: getInitials(tenant.businessName).slice(0, 4),
      logoUrl: tenant.logo_url ?? "",
      ...(tenant.brand_color && HEX_COLOR_REGEX.test(tenant.brand_color) ? { mainColor: tenant.brand_color } : {}),
      headline: tenant.headline ?? "",
      supportingMessage: tenant.supporting_message ?? "",
      coverPhotoUrl: tenant.cover_photo_url ?? "",
      about: tenant.about ?? "",
      businessEmail: tenant.email ?? "",
      phoneNumber: tenant.phone ?? "",
      streetAddress: tenant.address ?? "",
      ...(typeof tenant.hours_mon_fri === "string" ? { hoursMonFri: tenant.hours_mon_fri } : {}),
      ...(typeof tenant.hours_sat === "string" ? { hoursSat: tenant.hours_sat } : {}),
      ...(typeof tenant.hours_sun === "string" ? { hoursSun: tenant.hours_sun } : {}),
      showOpeningHours: tenant.show_opening_hours ?? true,
      subdomain: tenant.slug,
    };
    const mergedFields = options?.initialFields
      ? { ...fallbackFields, ...options.initialFields }
      : fallbackFields;
    const savedStep = options?.initialMeta?.step ?? 0;

    return {
      step: entryStep ?? savedStep,
      confirmedSubdomain: options?.initialMeta?.confirmedSubdomain ?? "",
      published: null,
      searchReviewed: options?.initialMeta?.searchReviewed ?? false,
      data: createSetupData(mergedFields),
    };
  });

  const [draft, setDraft] = React.useState<SetupDraft>(initialSnapshot);
  const [ready, setReady] = React.useState(hasServerBootstrap);
  const [savedDraft, setSavedDraft] = React.useState<SetupDraft | undefined>(
    hasServerBootstrap ? initialSnapshot : undefined
  );
  const [saveError, setSaveError] = React.useState("");
  const onSaveDraftRef = React.useRef(options?.onSaveDraft);
  React.useEffect(() => {
    onSaveDraftRef.current = options?.onSaveDraft;
  }, [options?.onSaveDraft]);

  React.useEffect(() => {
    if (hasServerBootstrap) return;
    let cancelled = false;
    loadSetupDraft(storageKey).then((previous) => {
      if (cancelled || !previous) return;
      const step = initialStep.current ?? previous.step;
      setDraft(step === previous.step ? previous : { ...previous, step });
      setSavedDraft(previous);
    }).catch(() => {
      if (!cancelled) setSaveError("Draft storage is unavailable in this browser.");
    }).finally(() => {
      if (!cancelled) setReady(true);
    });
    return () => { cancelled = true; };
  }, [hasServerBootstrap, storageKey]);

  const persist = React.useCallback(async (snapshot: SetupDraft) => {
    const serverSave = onSaveDraftRef.current;
    if (serverSave) {
      try {
        await serverSave(snapshot);
        setSavedDraft(snapshot);
        setSaveError("");
        void saveSetupDraft(storageKey, snapshot).catch(() => undefined);
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not save your draft. Keep this page open and try again.";
        setSaveError(message);
        throw error instanceof Error ? error : new Error(message);
      }
    }

    try {
      await saveSetupDraft(storageKey, snapshot);
      setSavedDraft(snapshot);
      setSaveError("");
    } catch {
      setSaveError("Could not save your draft in this browser. Keep this page open and try again.");
      throw new Error("Could not save the website draft in this browser.");
    }
  }, [storageKey]);

  return { tenant, draft, setDraft, ready, savedDraft, saveError, persist };
}
