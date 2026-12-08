"use client";

import { useEffect, useId, useState } from "react";
import type { FormEvent, JSX } from "react";
import { loadNotificationSettingsAction, saveNotificationSettingsAction } from "@/app/actions/notifications";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DashboardModal, DashboardModalBody, DashboardModalFooter, DashboardModalHeader } from "@/components/ui/dashboard-modal";
import { Spinner } from "@/components/ui/spinner";
import type { Channels } from "@/features/user-notifications/preferences";
import type { Audience } from "@/features/user-notifications/schema";
import type { NotificationSettings } from "@/features/user-notifications/service";

const channels: readonly { key: keyof Channels; label: string }[] = [
  { key: "inApp", label: "In app" },
  { key: "email", label: "Email" },
];

/** which notices a person gets, and where */
export function NotificationSettingsDialog({ slug, audience, onClose }: { slug: string; audience: Audience; onClose: () => void }): JSX.Element {
  const titleId = useId();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let current = true;
    const unavailable = "Your settings could not be loaded. Check your connection and try again.";
    loadNotificationSettingsAction({ slug, audience })
      .then((result) => {
        if (!current) return;
        if (result.ok) setSettings(result.value);
        else setProblem(result.error);
      })
      .catch(() => {
        if (current) setProblem(unavailable);
      });
    return () => {
      current = false;
    };
  }, [slug, audience]);

  function choose(topic: string, key: keyof Channels, value: boolean): void {
    setSettings((current) => current && { ...current, topics: current.topics.map((row) => (row.topic === topic ? { ...row, [key]: value } : row)) });
  }

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!settings) return;
    setSaving(true);
    setProblem(null);
    const choices = settings.topics.map(({ topic, inApp, email }) => ({ topic, inApp, email }));
    const result = await saveNotificationSettingsAction({ slug, audience, choices }).catch(() => null);
    setSaving(false);
    if (result?.ok) onClose();
    else setProblem(result?.error ?? "Your settings could not be saved. Please try again.");
  }

  const emailMissing = settings?.emailReady === false;

  return (
    <DashboardModal open onClose={onClose} labelledBy={titleId} className="max-w-lg" busy={saving} onSubmit={(event) => void save(event)}>
      <DashboardModalHeader titleId={titleId} title="Notification settings" description="Choose what you hear about, and where." onClose={onClose} busy={saving} />
      <DashboardModalBody>
        {!settings && !problem && (
          <p role="status" className="flex items-center gap-2 text-sm text-muted"><Spinner className="text-burnt" /> Loading your settings…</p>
        )}
        {settings && (
          <div className="divide-y divide-hairline">
            {settings.topics.map((row) => (
              <fieldset key={row.topic} className="py-4 first:pt-0 last:pb-0">
                <legend className="sr-only">{row.label}</legend>
                <p aria-hidden="true" className="text-sm font-semibold">{row.label}</p>
                <p className="text-xs leading-5 text-muted">{row.description}</p>
                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
                  {channels.map(({ key, label }) => (
                    <Checkbox key={key} label={label} checked={row[key]} disabled={saving || (key === "email" && emailMissing)} onChange={(value) => choose(row.topic, key, value)} />
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        )}
        {emailMissing && <p className="text-xs leading-5 text-muted">Email is not available yet.</p>}
        {problem && <p role="alert" className="text-sm text-danger-dark">{problem}</p>}
      </DashboardModalBody>
      <DashboardModalFooter>
        <Button variant="secondary" size="form" onClick={onClose} disabled={saving}>Cancel</Button>
        <Button type="submit" variant="brand" size="form" disabled={!settings || saving}>
          {saving && <Spinner />} Save
        </Button>
      </DashboardModalFooter>
    </DashboardModal>
  );
}
