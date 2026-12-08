import Link from "next/link";
import { TutorialReplayButton } from "@/features/tutorial";

type ChooserBranch = { id: string; name: string; address: string | null };

export function BranchChooser({ slug, service, branches }: { slug: string; service?: string; branches: ChooserBranch[] }) {
  const hrefFor = (id: string) => {
    const params = new URLSearchParams({ branch: id });
    if (service) params.set("service", service);
    return `/${slug}/book?${params}`;
  };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-12 sm:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl text-ink">Choose a branch</h1>
        <p className="text-sm text-muted">Select where you would like to book. You will see that branch’s services, staff, hours and availability.</p>
      </div>
      <ul data-tutorial-target="storefront-branches" className="flex flex-col gap-3">
        {branches.map((branch) => (
          <li key={branch.id}>
            <Link
              href={hrefFor(branch.id)}
              className="flex flex-col gap-1 rounded-lg border border-line bg-white p-4 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burnt"
            >
              <span className="text-base font-semibold text-ink">{branch.name}</span>
              {branch.address ? <span className="text-sm text-muted">{branch.address}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
      <TutorialReplayButton startLabel="How booking works" />
    </main>
  );
}
