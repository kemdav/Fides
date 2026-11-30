export const staffRoleLabels = {
  owner: "Owner",
  admin: "Admin",
  receptionist: "Receptionist",
  staff: "Service Staff",
};

export type WorkspaceRole = keyof typeof staffRoleLabels;

/** an account role that works in a business. customers do not */
export function workspaceRole(role: WorkspaceRole | "customer" | null | undefined): WorkspaceRole | undefined {
  return role && role !== "customer" ? role : undefined;
}

export function workspaceRoleFromLabel(label?: string | null): WorkspaceRole | undefined {
  switch (label?.trim().toLowerCase()) {
    case "owner":
    case "business owner": return "owner";
    case "admin": return "admin";
    case "receptionist": return "receptionist";
    case "staff":
    case "service staff": return "staff";
    default: return undefined;
  }
}

export function canManageBookings(role: WorkspaceRole | "customer" | undefined): role is "owner" | "admin" | "receptionist" {
  return role === "owner" || role === "admin" || role === "receptionist";
}
