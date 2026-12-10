import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { publicWebsiteSettings } from "../storefront/public-view.ts";
import { isKnownBusinessPath } from "../tenant/business-routes.ts";
import { domainVerificationToken, evaluateDomainDns, isPlatformOwnedDomain, ownershipRecordHost, shouldDropDomain } from "../tenant/domain-dns.ts";
import { resolveTenantFromHostname } from "../tenant/get-tenant.ts";
import { routeTenantHost } from "../tenant/host-routing.ts";

// tests run without NEXT_PUBLIC_PLATFORM_DOMAIN, so the platform domain is localhost:3000

describe("resolveTenantFromHostname", () => {
  it("treats the platform host and ip addresses as the platform", () => {
    for (const host of ["localhost:3000", "localhost", "127.0.0.1:3000", ""]) {
      const result = resolveTenantFromHostname(host);
      assert.equal(result.slug, null, host);
      assert.equal(result.customDomain, null, host);
      assert.equal(result.isPlatformHost, true, host);
    }
  });

  it("reads the business from a subdomain", () => {
    assert.equal(resolveTenantFromHostname("Bella-Vita.localhost:3000").slug, "bella-vita");
  });

  it("never treats reserved or nested subdomains as a business", () => {
    assert.equal(resolveTenantFromHostname("admin.localhost:3000").slug, null);
    assert.equal(resolveTenantFromHostname("a.b.localhost:3000").slug, null);
  });

  it("offers other domains for the custom domain lookup", () => {
    const result = resolveTenantFromHostname("WWW.BellaVita.ph:443");
    assert.equal(result.slug, null);
    assert.equal(result.customDomain, "www.bellavita.ph");
    assert.equal(result.isPlatformHost, false);
  });

  it("does not look up hosts that are not domains", () => {
    assert.equal(resolveTenantFromHostname("intranet").customDomain, null);
    assert.equal(resolveTenantFromHostname("bad_host.example.com").customDomain, null);
  });
});

describe("routeTenantHost", () => {
  it("serves business pages from the clean address", () => {
    assert.deepEqual(routeTenantHost("bella-vita", "/"), { kind: "rewrite", path: "/bella-vita" });
    assert.deepEqual(routeTenantHost("bella-vita", "/services"), { kind: "rewrite", path: "/bella-vita/services" });
    assert.deepEqual(routeTenantHost("bella-vita", "/dashboard/appointments"), { kind: "rewrite", path: "/bella-vita/dashboard/appointments" });
    assert.deepEqual(routeTenantHost("bella-vita", "/login"), { kind: "rewrite", path: "/bella-vita/login" });
    assert.deepEqual(routeTenantHost("bella-vita", "/contact"), { kind: "rewrite", path: "/bella-vita/contact" });
    assert.deepEqual(routeTenantHost("bella-vita", "/tenant-dashboard"), { kind: "rewrite", path: "/bella-vita/dashboard" });
  });

  it("keeps existing links that already start with the business", () => {
    assert.deepEqual(routeTenantHost("bella-vita", "/bella-vita"), { kind: "pass" });
    assert.deepEqual(routeTenantHost("bella-vita", "/bella-vita/customer/dashboard"), { kind: "pass" });
  });

  it("does not mistake a longer slug for the business", () => {
    assert.deepEqual(routeTenantHost("bella", "/bella-vita"), { kind: "rewrite", path: "/bella/bella-vita" });
  });

  it("leaves api, auth and next requests alone", () => {
    for (const path of ["/api/health", "/auth/callback", "/_next/data/x.json"]) {
      assert.deepEqual(routeTenantHost("bella-vita", path), { kind: "pass" }, path);
    }
  });

  it("sends platform pages to the platform address", () => {
    for (const path of ["/admin", "/admin/tenants", "/staff-access", "/privacy", "/unsubscribe"]) {
      assert.deepEqual(routeTenantHost("bella-vita", path), { kind: "platform" }, path);
    }
  });
});

describe("custom domain dns", () => {
  const base = { token: "fides-verify=abc123", platformDomain: "fides.app", platformIp: "76.76.21.21" };

  it("verifies a www domain with this business's token and the cname", () => {
    const result = evaluateDomainDns({
      ...base,
      domain: "www.bellavita.ph",
      answers: { txt: [["fides-verify=abc123"]], cnames: ["domains.fides.app."], addresses: null },
    });
    assert.deepEqual(result, { ownershipVerified: true, routingVerified: true });
  });

  it("verifies a root domain with the platform address", () => {
    const result = evaluateDomainDns({
      ...base,
      domain: "bellavita.ph",
      answers: { txt: [["fides-verify=", "abc123"]], cnames: null, addresses: ["76.76.21.21"] },
    });
    assert.deepEqual(result, { ownershipVerified: true, routingVerified: true });
  });

  it("does not accept another business's token", () => {
    const result = evaluateDomainDns({
      ...base,
      domain: "www.bellavita.ph",
      answers: { txt: [["fides-verify=other99"], ["v=spf1 include:fides-verify=abc123"]], cnames: ["domains.fides.app"], addresses: null },
    });
    assert.equal(result.ownershipVerified, false);
  });

  it("does not accept routing that points elsewhere", () => {
    assert.equal(evaluateDomainDns({
      ...base,
      domain: "www.bellavita.ph",
      answers: { txt: [["fides-verify=abc123"]], cnames: ["notfides.app.evil.com"], addresses: null },
    }).routingVerified, false);
    assert.equal(evaluateDomainDns({
      ...base,
      domain: "bellavita.ph",
      answers: { txt: [["fides-verify=abc123"]], cnames: null, addresses: ["1.2.3.4"] },
    }).routingVerified, false);
  });

  it("reads the ownership record from the root domain", () => {
    assert.equal(ownershipRecordHost("WWW.BellaVita.ph."), "bellavita.ph");
    assert.equal(ownershipRecordHost("bellavita.ph"), "bellavita.ph");
  });

  it("refuses fides addresses as custom domains", () => {
    assert.equal(isPlatformOwnedDomain("fides.app", "fides.app"), true);
    assert.equal(isPlatformOwnedDomain("other.fides.app", "fides.app"), true);
    assert.equal(isPlatformOwnedDomain("myfides.app", "fides.app"), false);
  });
});

describe("isKnownBusinessPath", () => {
  it("knows every page folder under a business", () => {
    const root = join("src", "app", "(site)", "[slug]");
    const pages: string[] = [];
    const walk = (dir: string, parts: string[]): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) walk(join(dir, entry.name), [...parts, entry.name]);
        else if (entry.name === "page.tsx" && !parts.some((part) => part.startsWith("[..."))) {
          pages.push(`/bella-vita${parts.map((part) => `/${part.startsWith("[") ? "sample" : part}`).join("")}`);
        }
      }
    };
    walk(root, []);
    assert.ok(pages.length > 10);
    for (const page of pages) assert.equal(isKnownBusinessPath("bella-vita", page), true, page);
  });

  it("answers 404 for paths no page serves", () => {
    for (const path of ["/bella-vita/nope", "/bella-vita/services/nope", "/bella-vita/booking", "/bella-vita/about/x", "/other/services"]) {
      assert.equal(isKnownBusinessPath("bella-vita", path), false, path);
    }
  });

  it("leaves the customer portal and dashboard to their own not-found screens", () => {
    assert.equal(isKnownBusinessPath("bella-vita", "/bella-vita/dashboard/nope"), true);
    assert.equal(isKnownBusinessPath("bella-vita", "/bella-vita/customer/nope"), true);
    assert.equal(isKnownBusinessPath("bella-vita", "/bella-vita/services/"), true);
  });
});

describe("daily domain recheck", () => {
  const now = new Date("2026-12-10T00:00:00Z");

  it("keeps a domain through a short dns failure", () => {
    assert.equal(shouldDropDomain("2026-12-08T00:00:00Z", now), false);
  });

  it("drops a domain whose records are gone for over three days", () => {
    assert.equal(shouldDropDomain("2026-12-06T23:00:00Z", now), true);
    assert.equal(shouldDropDomain(null, now), true);
  });

  it("uses the stored token, or the business's default", () => {
    assert.equal(domainVerificationToken("1234567890abcdef", " fides-verify=custom "), "fides-verify=custom");
    assert.equal(domainVerificationToken("1234567890abcdef", null), "fides-verify=1234567890ab");
  });
});

describe("public storefront data", () => {
  const row = {
    typography: "serif", headline: "Hi", supporting_message: null, cover_photo_url: null, show_featured_services: true,
    show_contact_details: false, business_category: "Salon", about: null, business_email: "owner@example.com", phone_number: "+639170000000",
    instagram: null, street_address: "1 Street", city_province: "Cebu", postal_code: "6000", hours_mon_fri: "9-6", hours_sat: null, hours_sun: null,
    show_opening_hours: false, custom_domain: "www.shop.example.com", custom_domain_status: "pending_dns", page_title: null,
    meta_description: null, allow_indexing: true, social_title: null, social_description: null, social_image_url: null,
  };

  it("hides contact details, hours and an unverified domain the owner has not made public", () => {
    const settings = publicWebsiteSettings(row);
    assert.equal(settings.contact, null);
    assert.equal(settings.hours, null);
    assert.equal(settings.customDomain, null);
    assert.equal(JSON.stringify(settings).includes("owner@example.com"), false);
  });

  it("shows them once they are public", () => {
    const settings = publicWebsiteSettings({ ...row, show_contact_details: true, show_opening_hours: true, custom_domain_status: "active" });
    assert.equal(settings.contact?.email, "owner@example.com");
    assert.equal(settings.hours?.monFri, "9-6");
    assert.equal(settings.customDomain, "www.shop.example.com");
  });
});
