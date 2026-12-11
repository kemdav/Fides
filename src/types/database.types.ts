// the database types the app uses: the generated schema plus the few facts the generator cannot see.
// regenerate the schema with `npm run db:types`. keep this list short, and give each entry its reason.
import type { Database as Generated, Json } from "./database.generated";

export type { Json };

type GeneratedPublic = Generated["public"];

// sql function arguments the functions accept as null on purpose. the generator types every argument as non-null
type NullableArgs = {
  // a new plan has no code yet, a kept code has no new one, and empty limits mean unlimited
  save_plan: "p_code" | "p_new_code" | "p_staff_limit" | "p_branch_limit" | "p_appointment_limit";
  // a new service has no id, and description, category and photo are optional
  save_catalog_service: "p_id" | "p_description" | "p_category_id" | "p_image_url";
  // phone and photo are optional on a staff profile
  manage_staff_profile: "p_phone" | "p_image_url";
  // a walk-in may have no saved customer record, and notes are optional
  create_walkin_appointment_safe: "p_customer_id" | "p_notes";
  convert_waitlist_entry_to_appointment: "p_notes";
  // a package-only booking has no main service, and guests have no profile
  create_public_booking: "p_service_id" | "p_notes" | "p_customer_profile_id";
  // a change request may come without a note
  request_application_changes: "p_note";
};

type WithNullableArgs<Fn, Names extends PropertyKey> = Fn extends { Args: infer Args }
  ? Omit<Fn, "Args"> & { Args: { [Key in keyof Args]: Key extends Names ? Args[Key] | null : Args[Key] } }
  : Fn;

type Functions = {
  [Name in keyof GeneratedPublic["Functions"]]: Name extends keyof NullableArgs
    ? WithNullableArgs<GeneratedPublic["Functions"][Name], NullableArgs[Name]>
    : GeneratedPublic["Functions"][Name];
};

// the assign_branch trigger fills branch_id with the business's default branch when an insert leaves it out
type TriggerFilledBranch = "appointments" | "business_hours" | "resources" | "staff_members";

type WithOptionalBranch<Table> = Table extends { Insert: infer Insert }
  ? Omit<Table, "Insert"> & { Insert: Omit<Insert, "branch_id"> & { branch_id?: string } }
  : Table;

type TablesWithTriggers = {
  [Name in keyof GeneratedPublic["Tables"]]: Name extends TriggerFilledBranch
    ? WithOptionalBranch<GeneratedPublic["Tables"][Name]>
    : GeneratedPublic["Tables"][Name];
};

export type Database = Omit<Generated, "public"> & {
  public: Omit<GeneratedPublic, "Tables" | "Functions"> & {
    Tables: TablesWithTriggers;
    Functions: Functions;
  };
};

type PublicSchema = Database["public"];
type Readable = PublicSchema["Tables"] & PublicSchema["Views"];

export type Tables<Name extends keyof Readable> = Readable[Name] extends { Row: infer Row } ? Row : never;
export type TablesInsert<Name extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][Name] extends { Insert: infer Insert } ? Insert : never;
export type TablesUpdate<Name extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][Name] extends { Update: infer Update } ? Update : never;
export type Enums<Name extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][Name];
