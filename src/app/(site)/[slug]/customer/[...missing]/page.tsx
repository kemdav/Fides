import { notFound } from "next/navigation";

// unknown addresses in the customer portal render its own not-found page, inside the portal
export default function MissingCustomerPage(): never {
  notFound();
}
