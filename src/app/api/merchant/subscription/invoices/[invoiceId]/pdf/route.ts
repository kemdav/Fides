import { NextResponse } from "next/server";
import { z } from "zod";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";
import { buildSubscriptionInvoicePdf } from "@/lib/subscription-pdf";
import { readInvoiceForPdf } from "@/features/billing/invoices";
import { resolveTenantAccess } from "@/lib/merchant/access";

interface RouteContext {
  params: Promise<{ invoiceId: string }>;
}

export async function GET(_request: Request, context: RouteContext): Promise<NextResponse> {
  try {
    return await invoicePdf((await context.params).invoiceId);
  } catch (error) {
    logError("api.invoice-pdf", error);
    return NextResponse.json({ error: "The invoice could not be prepared." }, { status: 500 });
  }
}

async function invoicePdf(invoiceId: string): Promise<NextResponse> {
  if (!z.guid().safeParse(invoiceId).success) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const found = await readInvoiceForPdf(supabase, invoiceId);
  if (!found) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  // billing is for the people who run the business, and stays open while it is suspended
  const access = await resolveTenantAccess(supabase, found.tenantId, { allowSuspended: true });
  if (!access || (access.role !== "owner" && access.role !== "admin")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }
  const { invoice, timeZone } = found;

  const pdfBytes = buildSubscriptionInvoicePdf(invoice, timeZone);

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoice.invoiceNumber}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}