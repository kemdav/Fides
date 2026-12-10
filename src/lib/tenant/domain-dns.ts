/** dns answers for a custom domain; null when the lookup failed or found nothing */
export type DomainDnsAnswers = {
  txt: string[][] | null;
  cnames: string[] | null;
  addresses: string[] | null;
};

export type DomainDnsResult = { ownershipVerified: boolean; routingVerified: boolean };

function bareName(name: string): string {
  return name.trim().toLowerCase().replace(/\.$/, "");
}

/** the ownership record lives on the root domain ("@"), so www and root share it */
export function ownershipRecordHost(domain: string): string {
  return bareName(domain).replace(/^www\./, "");
}

/** the platform domain without a port, e.g. `fides.app` */
export function platformHost(platformDomain: string): string {
  return bareName(platformDomain).replace(/:\d+$/, "");
}

/** a custom domain may not be the platform's own domain or one of its subdomains */
export function isPlatformOwnedDomain(domain: string, platformDomain: string): boolean {
  const name = bareName(domain);
  const platform = platformHost(platformDomain);
  return name === platform || name.endsWith(`.${platform}`);
}

/**
 * ownership needs this business's exact token as a TXT record, so another business's token never counts.
 * routing needs a www CNAME to `domains.<platform>` or a root A record to the platform address.
 */
export function evaluateDomainDns(input: {
  domain: string;
  token: string;
  platformDomain: string;
  platformIp: string;
  answers: DomainDnsAnswers;
}): DomainDnsResult {
  const { answers } = input;
  const token = input.token.trim();
  const ownershipVerified = token.length > 0 && (answers.txt ?? []).some((chunks) => chunks.join("").trim() === token);

  const platform = platformHost(input.platformDomain);
  const routingVerified = bareName(input.domain).startsWith("www.")
    ? (answers.cnames ?? []).some((name) => {
      const target = bareName(name);
      return target === `domains.${platform}` || target === platform;
    })
    : (answers.addresses ?? []).includes(input.platformIp);

  return { ownershipVerified, routingVerified };
}

/** the TXT value a business adds to prove it owns its domain */
export function domainVerificationToken(tenantId: string, stored?: string | null): string {
  return stored?.trim() || `fides-verify=${tenantId.slice(0, 12)}`;
}

/** how long a verified domain may fail its daily check before it stops routing, so a dns hiccup never takes a website offline */
export const DOMAIN_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

/** whether a verified domain whose daily check failed should go back to pending */
export function shouldDropDomain(verifiedAt: string | null, now: Date): boolean {
  const verified = verifiedAt ? Date.parse(verifiedAt) : Number.NaN;
  return Number.isNaN(verified) || now.getTime() - verified > DOMAIN_GRACE_MS;
}
