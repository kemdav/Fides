import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { resolveTenantAccess } from "@/lib/merchant/access";
import { getMerchantTransactions } from "@/lib/merchant/overview";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database.types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const access = await resolveTenantAccess(supabase, undefined, { allowSuspended: true });
    if (!access) {
      return NextResponse.json({ error: "No active merchant tenant." }, { status: 403 });
    }
    if (access.role !== "owner" && access.role !== "admin") {
      return NextResponse.json({ error: "You do not have permission to view transaction reports." }, { status: 403 });
    }

    const params = request.nextUrl.searchParams;
    const page = Number(params.get("page") ?? "1");
    const pageSize = Number(params.get("pageSize") ?? "25");
    const search = params.get("search")?.trim().slice(0, 80) || undefined;
    const statusParam = params.get("status");
    const status = ["pending", "paid", "refunded", "voided", "failed"].includes(statusParam ?? "")
      ? statusParam as Database["public"]["Enums"]["payment_status"]
      : undefined;
    const sortParam = params.get("sort");
    const sort = sortParam === "amount_cents" || sortParam === "status"
      ? sortParam
      : "paid_at";
    const direction = params.get("direction") === "asc" ? "asc" : "desc";

    const result = await getMerchantTransactions(supabase, {
      tenantId: access.tenantId,
      page: Number.isFinite(page) ? page : 1,
      pageSize: Number.isFinite(pageSize) ? pageSize : 25,
      search,
      status,
      sort,
      direction,
    });

    return NextResponse.json(result);
  } catch (error) {
    logError("api.merchant.transactions", error);
    return NextResponse.json({ error: "Transactions could not be loaded." }, { status: 500 });
  }
}
