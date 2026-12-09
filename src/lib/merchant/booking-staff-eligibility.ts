export function getEligibleBookingStaff<T extends { id: string }>(
  service: { eligibleStaffIds: string[] } | undefined,
  staff: T[],
): T[] {
  if (!service) return [];

  // Services with no stored assignments are treated as unrestricted by the booking actions.
  const { eligibleStaffIds } = service;
  return eligibleStaffIds.length === 0
    ? staff
    : staff.filter((member) => eligibleStaffIds.includes(member.id));
}

/**
 * Filters active staff members to those eligible for every selected service
 * and every bundled service of selected packages.
 */
export function getEligibleBookingStaffForSelection<T extends { id: string }>(
  selectedServices: readonly { eligibleStaffIds: readonly string[] }[],
  selectedPackages: readonly {
    bundledServices: readonly { eligibleStaffIds: readonly string[] }[];
  }[],
  staff: T[],
): T[] {
  const requirements = [
    ...selectedServices,
    ...selectedPackages.flatMap((pkg) => pkg.bundledServices),
  ];
  if (requirements.length === 0) return [];

  return staff.filter((member) =>
    requirements.every(
      (item) =>
        item.eligibleStaffIds.length === 0 ||
        item.eligibleStaffIds.includes(member.id)
    )
  );
}

