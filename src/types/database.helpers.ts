import type { ActivityCategory as DatabaseActivityCategory, Enums, Tables, TablesInsert } from "./database.types";

export type AppRole = Enums<"app_role">;
export type ActivityCategory = DatabaseActivityCategory;

export type AccountApplicationRow = Tables<"account_applications">;
export type RejectedAccountRow = Tables<"rejected_accounts">;
export type ApplicationIdentityRow = Tables<"application_identities">;
export type ApplicationBusinessRow = Tables<"application_businesses">;
export type ApplicationDocumentRow = Tables<"application_documents">;
export type ApplicationDocumentInsert = TablesInsert<"application_documents">;
export type AdminActivityRow = Tables<"admin_activity_log">;
