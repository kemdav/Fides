import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { CustomerRegistrationInput } from "./schema";

export async function createVerifiedCustomer(input: CustomerRegistrationInput): Promise<"created" | "duplicate" | "failed"> {
  // registration runs before a session exists and only after the email code is verified
  const { error } = await createAdminClient().auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    app_metadata: { role: "customer", customer_signup_slug: input.slug },
    user_metadata: { full_name: input.fullName, phone: input.phone },
  });

  if (!error) return "created";
  if (error.code === "email_exists" || error.code === "user_already_exists") return "duplicate";
  return "failed";
}
