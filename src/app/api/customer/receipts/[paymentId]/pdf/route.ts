import { NextResponse } from "next/server";
import { z } from "zod";
import { readReceiptDocument } from "@/features/customer-appointments/bookings";
import { buildReceiptPdf } from "@/features/customer-appointments/receipt-pdf";
import { receiptPdfName } from "@/features/customer-appointments/receipt-pdf-name";
import { logError } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";

export async function GET(_request: Request, context: { params: Promise<{ paymentId: string }> }): Promise<NextResponse> {
  try {
    const { paymentId } = await context.params;
    if (!z.guid().safeParse(paymentId).success) return NextResponse.json({ error: "Receipt not found." }, { status: 404 });

    const { data: { user } } = await (await createClient()).auth.getUser();
    if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const document = await readReceiptDocument(user.id, paymentId);
    if (!document) return NextResponse.json({ error: "Receipt not found." }, { status: 404 });

    return new NextResponse(Buffer.from(buildReceiptPdf(document)), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${receiptPdfName(document.receipt.number)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    logError("api.receipt-pdf", error);
    return NextResponse.json({ error: "The receipt could not be prepared." }, { status: 500 });
  }
}
