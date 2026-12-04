import { z } from "zod";

export const SEARCH_MIN = 2;
export const SEARCH_LIMIT = 5;

export type SearchGroup = "businesses" | "applications" | "invoices";

export type SearchHit = { key: string; group: SearchGroup; title: string; detail: string; href: string };

export const groupLabels: Record<SearchGroup, string> = {
  businesses: "Businesses",
  applications: "Verification",
  invoices: "Invoices",
};

export const searchInput = z.strictObject({ query: z.string().trim().min(SEARCH_MIN, "Type at least 2 characters.").max(80) });
