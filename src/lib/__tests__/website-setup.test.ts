import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeSetupCompletion,
  deriveDefaultHeadline,
  deriveInitials,
  deriveVerificationState,
  extractSetupMeta,
  formatCityProvince,
  isSetupPhone,
  isTenantSetupAssetUrl,
  mapBusinessTypeToSetupCategory,
  mergeSetupDraft,
  normalizeIanaTimezone,
  normalizeSetupPhone,
  setupMediaExtension,
  stripSetupMeta,
  validateSetupMediaFile,
} from "../../features/website-setup/model.ts";
import {
  checkSubdomainInput,
  dismissSetupInput,
  markSetupCompleteInput,
  publishSetupInput,
  saveSetupDraftInput,
  setupTenantInput,
} from "../../features/website-setup/schema.ts";

const TENANT_ID = "11111111-1111-4111-8111-111111111111";

describe("website setup model helpers", () => {
  it("maps tenant status into verification banner states", () => {
    assert.equal(deriveVerificationState("active"), "ready");
    assert.equal(deriveVerificationState("suspended"), "suspended");
    assert.equal(deriveVerificationState("archived"), "suspended");
    assert.equal(deriveVerificationState("pending"), "pending");
    assert.equal(deriveVerificationState(null), "pending");
  });

  it("normalizes and validates philippine contact numbers consistently with website-phone", () => {
    for (const raw of ["+63 917 555 0148", "0917-555-0148", "639175550148", "9175550148"]) {
      const normalized = normalizeSetupPhone(raw);
      assert.equal(normalized, "+639175550148");
      assert.equal(isSetupPhone(normalized), true);
    }
    assert.equal(isSetupPhone("+63"), false);
    assert.equal(isSetupPhone("+63917abc0148"), false);
    assert.equal(isSetupPhone("+15551234"), false);
  });

  it("normalizes display timezone labels and derives initials", () => {
    assert.equal(normalizeIanaTimezone("Asia/Manila (UTC+08:00)"), "Asia/Manila");
    assert.equal(normalizeIanaTimezone("Invalid/Zone"), "Asia/Manila");
    assert.equal(deriveInitials("Bella Vita Studio"), "BV");
    assert.equal(deriveInitials("Sol"), "SO");
    assert.equal(deriveInitials("   "), "");
  });

  it("round-trips setup metadata inside draft_settings without leaking _setup into fields", () => {
    const merged = mergeSetupDraft(
      { businessName: "Bella Vita", headline: "Book online" },
      { step: 4, confirmedSubdomain: "Bella-Vita", searchReviewed: true, dismissedAt: null }
    );
    assert.deepEqual(extractSetupMeta(merged), {
      step: 4,
      confirmedSubdomain: "bella-vita",
      searchReviewed: true,
      dismissedAt: null,
    });
    assert.deepEqual(stripSetupMeta(merged), {
      businessName: "Bella Vita",
      headline: "Book online",
    });
    assert.equal(setupMediaExtension("image/jpeg"), "jpg");
    assert.equal(setupMediaExtension("image/svg+xml"), "svg");
    assert.equal(setupMediaExtension("application/pdf"), null);
  });

  it("computes setup completion checklist including cover photo and active service gate", () => {
    const complete = computeSetupCompletion({
      logoInitials: "BV",
      typography: "Ovo + Mulish",
      mainColor: "#FFFFEB",
      secondaryColor: "#ADD8E6",
      accentColor: "#C35000",
      headline: "Relax and refresh.",
      coverPhotoUrl: "https://example.supabase.co/storage/v1/object/public/tenant-assets/t/cover/1.jpg",
      businessEmail: "hello@bellavita.ph",
      phoneNumber: "0917-555-0148",
      subdomain: "bella-vita",
      serviceCount: 2,
    });
    assert.equal(complete.requiredComplete, true);
    assert.equal(complete.percent, 100);

    const missingCoverAndService = computeSetupCompletion({
      logoInitials: "BV",
      typography: "Ovo + Mulish",
      mainColor: "#FFFFEB",
      secondaryColor: "#ADD8E6",
      accentColor: "#C35000",
      headline: "Relax and refresh.",
      coverPhotoUrl: "",
      businessEmail: "hello@bellavita.ph",
      phoneNumber: "+639175550148",
      subdomain: "bella-vita",
      serviceCount: 0,
    });
    assert.equal(missingCoverAndService.hasCoverPhoto, false);
    assert.equal(missingCoverAndService.hasServices, false);
    assert.equal(missingCoverAndService.requiredComplete, false);
  });

  it("maps registration business types to setup categories, headlines, and city/province labels", () => {
    assert.equal(mapBusinessTypeToSetupCategory("Salon & Spa"), "Beauty & wellness");
    assert.equal(mapBusinessTypeToSetupCategory("Dental Clinic"), "Healthcare");
    assert.equal(mapBusinessTypeToSetupCategory("Fitness & Training Studio"), "Fitness");
    assert.equal(mapBusinessTypeToSetupCategory("IT, BPO & Digital Services"), "Professional services");
    assert.equal(mapBusinessTypeToSetupCategory("Other Service Provider"), "Other");
    assert.equal(deriveDefaultHeadline("Smile Clinic", "Dental Clinic"), "Trusted care, easy to book online.");
    assert.equal(deriveDefaultHeadline("Acme Advisory", "Professional & Corporate Consulting"), "Book your appointment with Acme Advisory.");
    assert.equal(formatCityProvince("Cebu City", "Cebu"), "Cebu City, Cebu");
    assert.equal(formatCityProvince("Makati", "Makati"), "Makati");
  });

  it("validates tenant-scoped storage asset URLs and rejects cross-tenant or unsafe URLs", () => {
    const supabaseUrl = "https://example.supabase.co";
    assert.equal(
      isTenantSetupAssetUrl(
        `${supabaseUrl}/storage/v1/object/public/tenant-assets/${TENANT_ID}/cover/abc-123.jpg`,
        supabaseUrl,
        TENANT_ID,
        "cover"
      ),
      true
    );
    assert.equal(
      isTenantSetupAssetUrl(
        `${supabaseUrl}/storage/v1/object/public/tenant-assets/${TENANT_ID}/logo/mark.svg`,
        supabaseUrl,
        TENANT_ID,
        "logo"
      ),
      true
    );
    assert.equal(
      isTenantSetupAssetUrl(
        `${supabaseUrl}/storage/v1/object/public/tenant-assets/other-tenant/cover/abc-123.jpg`,
        supabaseUrl,
        TENANT_ID,
        "cover"
      ),
      false
    );
    assert.equal(
      isTenantSetupAssetUrl(
        `${supabaseUrl}/storage/v1/object/public/tenant-assets/${TENANT_ID}/cover/mark.svg`,
        supabaseUrl,
        TENANT_ID,
        "cover"
      ),
      false
    );
    assert.equal(isTenantSetupAssetUrl("javascript:alert(1)", supabaseUrl, TENANT_ID, "logo"), false);
  });

  it("validates logo and cover media types, empty files, and 2 MB / 5 MB size limits", () => {
    const mb = 1024 * 1024;
    assert.equal(validateSetupMediaFile({ type: "image/png", size: 2 * mb }, "logo"), null);
    assert.equal(validateSetupMediaFile({ type: "image/svg+xml", size: 50_000 }, "logo"), null);
    assert.equal(validateSetupMediaFile({ type: "image/png", size: 2 * mb + 1 }, "logo"), "Choose a file up to 2 MB.");
    assert.equal(validateSetupMediaFile({ type: "application/pdf", size: 1024 }, "logo"), "Choose a PNG, JPEG, WebP, or SVG logo.");
    assert.equal(validateSetupMediaFile({ type: "image/png", size: 0 }, "logo"), "Choose an image file that is not empty.");

    assert.equal(validateSetupMediaFile({ type: "image/jpeg", size: Math.round(4.5 * mb) }, "cover"), null);
    assert.equal(validateSetupMediaFile({ type: "image/webp", size: 5 * mb }, "cover"), null);
    assert.equal(validateSetupMediaFile({ type: "image/png", size: Math.round(5.2 * mb) }, "cover"), "Choose a file up to 5 MB.");
    assert.equal(validateSetupMediaFile({ type: "image/svg+xml", size: 1024 }, "cover"), "Choose a PNG, JPEG, or WebP cover photo.");
    assert.equal(validateSetupMediaFile({ type: "image/jpeg", size: 0 }, "cover"), "Choose an image file that is not empty.");
  });
});

describe("website setup input schemas", () => {
  const validPublishData = {
    businessName: "Bella Vita Studio",
    logoUrl: "",
    logoInitials: "BV",
    typography: "Ovo + Mulish",
    mainColor: "#FFFFEB",
    secondaryColor: "#ADD8E6",
    accentColor: "#C35000",
    headline: "A little time for yourself.",
    supportingMessage: "Calm treatments tailored to you.",
    coverPhotoName: "hero.jpg",
    coverPhotoUrl: "https://example.supabase.co/storage/v1/object/public/tenant-assets/111/cover/abc.jpg",
    showFeaturedServices: true,
    showContactDetails: true,
    businessCategory: "Beauty & wellness",
    about: "Studio bio",
    businessEmail: "hello@bellavita.ph",
    phoneNumber: "0917-555-0148",
    instagram: "@bellavita",
    streetAddress: "123 Main St",
    cityProvince: "Makati",
    postalCode: "1200",
    hoursMonFri: "9:00 AM – 6:00 PM",
    hoursSat: "10:00 AM – 5:00 PM",
    hoursSun: "Closed",
    timeZone: "Asia/Manila (UTC+08:00)",
    showOpeningHours: true,
    subdomain: "bella-vita",
    customDomain: "",
    isDomainVerified: false,
    pageTitle: "",
    metaDescription: "",
    allowIndexing: true,
    socialTitle: "",
    socialDescription: "",
  };

  it("validates state, subdomain, draft, publish and dismiss payloads", () => {
    assert.equal(setupTenantInput.safeParse({ tenantId: TENANT_ID }).success, true);
    assert.equal(dismissSetupInput.safeParse({ tenantId: TENANT_ID }).success, true);
    assert.equal(markSetupCompleteInput.safeParse({ tenantId: TENANT_ID }).success, true);
    assert.equal(checkSubdomainInput.safeParse({ tenantId: TENANT_ID, subdomain: "My-Salon" }).success, true);
    assert.equal(
      saveSetupDraftInput.safeParse({
        tenantId: TENANT_ID,
        step: 2,
        confirmedSubdomain: "my-salon",
        searchReviewed: false,
        data: { headline: "Hello", isPublished: true },
      }).success,
      true
    );

    const parsed = publishSetupInput.safeParse({
      tenantId: TENANT_ID,
      data: { ...validPublishData, isPublished: true },
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.data.phoneNumber, "+639175550148");
    }
  });

  it("rejects reserved subdomains, missing cover photo, invalid phones, bad step numbers, and extra envelope keys", () => {
    assert.equal(checkSubdomainInput.safeParse({ tenantId: TENANT_ID, subdomain: "admin" }).success, false);
    assert.equal(checkSubdomainInput.safeParse({ tenantId: TENANT_ID, subdomain: "ab" }).success, false);
    assert.equal(
      publishSetupInput.safeParse({
        tenantId: TENANT_ID,
        data: { ...validPublishData, coverPhotoUrl: "" },
      }).success,
      false
    );
    assert.equal(
      publishSetupInput.safeParse({
        tenantId: TENANT_ID,
        data: { ...validPublishData, phoneNumber: "not-a-phone" },
      }).success,
      false
    );
    assert.equal(
      saveSetupDraftInput.safeParse({
        tenantId: TENANT_ID,
        step: 7,
        confirmedSubdomain: "",
        searchReviewed: false,
        data: {},
      }).success,
      false
    );
    assert.equal(
      dismissSetupInput.safeParse({ tenantId: TENANT_ID, extra: true }).success,
      false
    );
    assert.equal(
      publishSetupInput.safeParse({
        tenantId: TENANT_ID,
        data: { ...validPublishData, customDomain: "not a domain" },
      }).success,
      false
    );
    assert.equal(
      publishSetupInput.safeParse({
        tenantId: TENANT_ID,
        data: { ...validPublishData, coverPhotoUrl: "javascript:alert(1)" },
      }).success,
      false
    );
    assert.equal(
      publishSetupInput.safeParse({
        tenantId: TENANT_ID,
        data: { ...validPublishData, logoUrl: "data:image/png;base64,AAAA" },
      }).success,
      false
    );
  });
});
