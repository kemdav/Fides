import { z } from "zod";
import { isWorkspaceSlug } from "@/lib/tenant/login-path";

export const workspaceLoginSchema = z.object({
  slug: z.string().refine(isWorkspaceSlug),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(1024),
});

export type WorkspaceLoginInput = z.infer<typeof workspaceLoginSchema>;
export type WorkspaceLoginState =
  | { status: "default" }
  | { status: "field-error"; email?: string; fieldErrors: { email?: string; password?: string } }
  | { status: "invalid-credentials" | "unverified-email" | "rate-limited" | "error"; email?: string; message: string };
