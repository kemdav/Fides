"use client";

import { Surface } from "@/components/admin/primitives";
import { buttonClasses } from "@/components/ui/button";
import type { ExportFormat } from "@/features/customer-privacy/model";
import type { CustomerPrivacyLogItem } from "@/types/customers";
import { formatDateTimeManila } from "./customer-formatters";

type CustomerPrivacyCardProps = {
  erased: boolean;
  log: readonly CustomerPrivacyLogItem[];
  exporting: ExportFormat | null;
  onExport: (format: ExportFormat) => void;
  onErase: () => void;
};

export function CustomerPrivacyCard({ erased, log, exporting, onExport, onErase }: CustomerPrivacyCardProps) {
  return (
    <Surface className="rounded-xl border border-hairline bg-white p-5 sm:p-6">
      <h3 className="text-base font-semibold text-ink">Data privacy</h3>
      <p className="mt-1 text-xs text-subtle">
        Handle a data access or erasure request under the Data Privacy Act of 2012. Only the owner and admins can do this.
      </p>

      {erased ? (
        <p className="mt-4 rounded-lg bg-mist px-4 py-3 text-xs leading-relaxed text-body">
          This customer&apos;s personal data was erased. Their appointments and payments are kept without any personal details so your financial and BIR
          records stay complete.
        </p>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-mist p-4">
            <h4 className="text-sm font-semibold text-ink">Export personal data</h4>
            <p className="mt-1 text-xs leading-relaxed text-subtle">
              Download everything held about this customer: profile, notes, appointments, payments, reviews, waitlist and invitations.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={exporting !== null} onClick={() => onExport("json")} className={buttonClasses({ variant: "outline", size: "xs" })}>
                {exporting === "json" ? "Preparing…" : "Download JSON"}
              </button>
              <button type="button" disabled={exporting !== null} onClick={() => onExport("csv")} className={buttonClasses({ variant: "outline", size: "xs" })}>
                {exporting === "csv" ? "Preparing…" : "Download CSV"}
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-danger/30 p-4">
            <h4 className="text-sm font-semibold text-ink">Erase personal data</h4>
            <p className="mt-1 text-xs leading-relaxed text-subtle">
              Permanently removes the name, contact details, birthday, notes and invitations. Appointments and payments stay, anonymised. This cannot be
              undone.
            </p>
            <div className="mt-3">
              <button type="button" onClick={onErase} className={buttonClasses({ variant: "danger", size: "xs" })}>
                Erase personal data
              </button>
            </div>
          </div>
        </div>
      )}

      {log.length > 0 ? (
        <div className="mt-5 border-t border-mist pt-4">
          <h4 className="text-xs font-semibold uppercase text-subtle">Request history</h4>
          <ul className="mt-2 flex flex-col gap-1.5 text-xs text-body">
            {log.map((entry) => (
              <li key={entry.id}>
                {entry.kind === "export" ? "Data exported" : "Personal data erased"} &middot; {formatDateTimeManila(entry.createdAt)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Surface>
  );
}
