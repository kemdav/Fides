import "server-only";
import { describeDevice } from "@/lib/auth/device-label";
import { fail, ok } from "@/lib/result";
import type { ActionResult } from "@/lib/result";
import { listSessions, revokeOtherSessions, revokeSession } from "./queries";
import type { SessionClient } from "./queries";

export type SessionView = { id: string; device: string; mobile: boolean; current: boolean; lastActive: string };

export async function loadSessions(client: SessionClient): Promise<SessionView[] | null> {
  const rows = await listSessions(client);
  return rows?.map((row) => {
    const { label, mobile } = describeDevice(row.user_agent);
    return { id: row.id, device: label, mobile, current: row.is_current, lastActive: row.updated_at };
  }) ?? null;
}

export async function signOutDevice(client: SessionClient, sessionId: string): Promise<ActionResult<null>> {
  const revoked = await revokeSession(client, sessionId);
  if (revoked === null) return fail("INTERNAL", "Could not sign out that device. Try again.");
  return revoked ? ok(null) : fail("NOT_FOUND", "That device is no longer available to sign out.");
}

export async function signOutOtherDevices(client: SessionClient): Promise<ActionResult<null>> {
  return (await revokeOtherSessions(client)) ? ok(null) : fail("INTERNAL", "Could not sign out other devices. Try again.");
}
