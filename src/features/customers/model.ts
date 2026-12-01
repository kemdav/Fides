import type { CustomerFilterOption, CustomerRegistryItem, CustomerRegistryStats } from "../../types/customers.ts";

export const CUSTOMER_PAGE_SIZE = 10;

export type CustomerListQuery = { query: string; filter: CustomerFilterOption; page: number };

export type CustomerPage = {
  rows: CustomerRegistryItem[];
  total: number;
  page: number;
  pages: number;
};

export type { CustomerRegistryStats };
