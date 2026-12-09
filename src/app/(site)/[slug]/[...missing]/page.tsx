import { notFound } from "next/navigation";

// unknown addresses under a business render that business's own not-found page
export default function MissingPage(): never {
  notFound();
}
