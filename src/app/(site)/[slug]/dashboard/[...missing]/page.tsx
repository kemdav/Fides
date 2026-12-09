import { notFound } from "next/navigation";

// unknown addresses in the workspace render the workspace's own not-found page
export default function MissingDashboardPage(): never {
  notFound();
}
