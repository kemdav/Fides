// what a signed-in customer can book from inside the portal, per branch
import "server-only";
import { loadPublicBranches } from "@/features/branches/service";
import { canBookOnline } from "@/features/plans/limits";
import { getBookingBootstrapData } from "@/lib/booking/queries";
import { getStorefrontTenant } from "@/lib/storefront";
import type { PortalCatalog } from "./model";

/** null when the business is not taking online bookings at all */
export async function readPortalCatalog(slug: string, contact: PortalCatalog["contact"]): Promise<PortalCatalog | null> {
  const tenant = await getStorefrontTenant(slug);
  if (!tenant || tenant.status !== "active") return null;
  const [branches, open] = await Promise.all([loadPublicBranches(tenant.id), canBookOnline(tenant.id)]);
  // one branch needs no choosing, so it is booked without naming it, as the public page does
  const choices = branches.length > 1 ? branches : [{ id: null, name: branches[0]?.name ?? tenant.name }];
  const loaded = await Promise.all(choices.map(async ({ id, name }) => {
    const bootstrap = await getBookingBootstrapData(slug, undefined, undefined, false, id);
    return bootstrap ? { id, name, bootstrap } : null;
  }));
  const available = loaded.flatMap((branch) => (branch ? [branch] : []));
  return available.length ? { open, contact, branches: available } : null;
}
