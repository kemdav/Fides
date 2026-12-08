import type { NextRequest } from "next/server";
import { isSitePublic } from "@/lib/storefront/visibility";
import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { TENANT_HEADER } from "@/lib/tenant/constants";
import { logError } from "@/lib/log";
import { limitByClient, MINUTES } from "@/lib/rate-limit";
import { z } from "zod";

export async function GET(request: NextRequest) {
  // public endpoint for published storefront settings
  if (await limitByClient("published-website-settings", { limit: 120, windowMs: MINUTES })) {
    return NextResponse.json({ error: "Too many requests. Try again shortly." }, { status: 429 });
  }
  try {
    const slug =
      request.nextUrl.searchParams.get("slug") ||
      request.nextUrl.searchParams.get("tenant") ||
      request.headers.get(TENANT_HEADER);

    const parsedSlug = z.string().trim().toLowerCase().min(1).max(63).regex(/^[a-z0-9-]+$/).safeParse(slug);
    if (!parsedSlug.success) {
      return NextResponse.json(
        { error: "Tenant slug or identifier is required" },
        { status: 400 }
      );
    }

    const admin = getAdminClient();
    if (!admin) {
      return NextResponse.json(
        { error: "Service unavailable" },
        { status: 503 }
      );
    }

    const { data: tenant, error: tenantError } = await admin
      .from("tenants")
      .select("id, name, slug, logo_url, brand_color, secondary_color, accent_color, status")
      .eq("slug", parsedSlug.data)
      .single();

    if (tenantError || !tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      );
    }

    if (tenant.status !== "active") {
      return NextResponse.json(
        { error: "Tenant is inactive" },
        { status: 403 }
      );
    }

    const { data: settings } = await admin
      .from("tenant_settings")
      .select(
        "is_published, typography, headline, supporting_message, cover_photo_name, cover_photo_url, show_featured_services, show_contact_details, business_category, about, business_email, phone_number, instagram, street_address, city_province, postal_code, hours_mon_fri, hours_sat, hours_sun, time_zone, show_opening_hours, custom_domain, custom_domain_status, page_title, meta_description, allow_indexing, social_title, social_description, social_image_url, social_image_name, published_at"
      )
      .eq("tenant_id", tenant.id)
      .maybeSingle();

    if (!isSitePublic(tenant.status, settings?.is_published)) {
      return NextResponse.json({ error: "Tenant is inactive" }, { status: 403 });
    }

    return NextResponse.json({
      tenant: {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        logoUrl: tenant.logo_url,
        brandColor: tenant.brand_color,
        secondaryColor: tenant.secondary_color,
        accentColor: tenant.accent_color,
      },
      settings: settings || null,
    });
  } catch (error) {
    logError("api.website-settings", error);
    return NextResponse.json({ error: "Could not load website settings." }, { status: 500 });
  }
}
