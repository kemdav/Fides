import type { Metadata } from "next";
import { unsubscribeInput } from "@/features/user-notifications/schema";
import { UnsubscribeForm } from "./unsubscribe-form";

export const metadata: Metadata = {
  title: "Email preferences",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function UnsubscribePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parsed = unsubscribeInput.safeParse(await searchParams);

  return (
    <main className="grid min-h-dvh place-items-center bg-powder px-4 py-8 text-ink">
      <section className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-lg sm:p-8">
        {parsed.success ? <UnsubscribeForm {...parsed.data} /> : (
          <div className="space-y-3">
            <h1 className="font-display text-[28px] leading-tight">This link is not complete</h1>
            <p className="text-sm leading-relaxed text-muted">Open the link from your email again, or sign in and change your emails under the bell.</p>
          </div>
        )}
      </section>
    </main>
  );
}
