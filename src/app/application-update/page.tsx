import type { Metadata } from "next";
import { linkToken } from "@/features/application-updates/schema";
import { openUpdateRequest, type UpdateRequestView } from "@/features/application-updates/service";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { ExpiredLink } from "./expired-link";
import { UpdateForm } from "./update-form";

export const metadata: Metadata = {
  title: "Update your application",
  robots: { index: false, follow: false },
  // the address carries the private link: never pass it on to another site
  referrer: "no-referrer",
};

export default async function ApplicationUpdatePage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token: raw } = await searchParams;
  const token = linkToken.safeParse(raw);
  let view: UpdateRequestView | null = { state: "invalid" };
  const limited = token.success && (await limitByClient("application-update-open", { limit: 30, windowMs: 15 * MINUTES }));
  if (limited) view = null;
  else if (token.success) {
    view = await openUpdateRequest(token.data).catch((error: unknown) => {
      logError("application-update.open", error);
      return null;
    });
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-powder px-4 py-8 text-ink">
      <section className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-white shadow-lg">
        <div className="border-b border-burnt/15 bg-burnt/10 px-6 py-4 text-center">
          <p className="font-display text-4xl leading-[1.2] text-burnt">Fides.</p>
        </div>
        <div className="p-6 sm:p-8">
          {view?.state === "open" && token.success ? <UpdateForm token={token.data} request={view} /> : null}
          {view?.state === "expired" && token.success ? <ExpiredLink token={token.data} /> : null}
          {view?.state === "invalid" ? (
            <Notice title="This link is not available">
              It may have been used already or replaced by a newer one. Open the latest email from Fides, sign in with the email
              and password you applied with, or contact us if you still need help.
            </Notice>
          ) : null}
          {view === null ? (
            <Notice title={limited ? "Too many attempts" : "Something went wrong"}>Please reload the page in a few minutes.</Notice>
          ) : null}
        </div>
      </section>
    </main>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h1 className="font-display text-[28px] leading-tight">{title}</h1>
      <p className="text-sm leading-relaxed text-muted">{children}</p>
    </div>
  );
}
