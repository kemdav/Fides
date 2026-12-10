import type { Enums, Tables, TablesInsert } from "./database.types";

export type AppRole = Enums<"app_role">;
// admin_activity_log.category is text in the database. these are the values the app writes
export type ActivityCategory = "verification" | "account" | "pricing" | "billing" | "security";

export type AccountApplicationRow = Tables<"account_applications">;
export type RejectedAccountRow = Tables<"rejected_accounts">;
export type ApplicationIdentityRow = Tables<"application_identities">;
export type ApplicationBusinessRow = Tables<"application_businesses">;
export type ApplicationDocumentRow = Tables<"application_documents">;
export type ApplicationDocumentInsert = TablesInsert<"application_documents">;
export type AdminActivityRow = Tables<"admin_activity_log">;
