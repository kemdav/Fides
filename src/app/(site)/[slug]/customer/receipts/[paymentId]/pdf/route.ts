import { NextResponse } from "next/server";
import { loadReceiptDocument, requireCustomerAccess } from "@/features/customer-receipts";
import { buildReceiptPdf } from "@/features/customer-receipts/pdf";
import { receiptPdfName } from "@/features/customer-receipts/model";
import { receiptParamsSchema } from "@/features/customer-receipts/schema";
import { logError } from "@/lib/log";

const STATUS = { NOT_FOUND: 404, UNAUTHENTICATED: 401, FORBIDDEN: 404, INTERNAL: 500 } as const;

export async function GET(_request: Request, context: { params: Promise<{ slug: string; paymentId: string }> }): Promise<NextResponse> {
  try {
    const params = receiptParamsSchema.safeParse(await context.params);
    if (!params.success) return NextResponse.json({ error: "Receipt not found." }, { status: 404 });

    // a missing or inactive business, a stranger and a payment of another business all answer 404
    const access = await requireCustomerAccess(params.data.slug);
    if (!access.ok) return NextResponse.json({ error: access.error }, { status: STATUS[access.code as keyof typeof STATUS] ?? 500 });

    const document = await loadReceiptDocument(access.value, params.data.paymentId);
    if (!document.ok) return NextResponse.json({ error: document.error }, { status: STATUS[document.code as keyof typeof STATUS] ?? 500 });

    return new NextResponse(Buffer.from(buildReceiptPdf(document.value)), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${receiptPdfName(document.value.receipt.number)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    logError("customer-receipts.pdf", error);
    return NextResponse.json({ error: "The receipt could not be prepared." }, { status: 500 });
  }
}
