import "server-only";
import dns from "node:dns/promises";
import { PLATFORM_DOMAIN, PLATFORM_IP } from "@/lib/tenant/constants";
import { evaluateDomainDns, ownershipRecordHost } from "@/lib/tenant/domain-dns";
import type { DomainDnsResult } from "@/lib/tenant/domain-dns";

const DNS_TIMEOUT_MS = 5000;

/** a lookup that gives up after a few seconds; a failed or empty lookup is null */
async function settle<R>(lookup: Promise<R>): Promise<R | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), DNS_TIMEOUT_MS);
  });
  try {
    return await Promise.race([lookup.catch(() => null), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** reads the ownership TXT record and the routing record for a custom domain and checks them against this business's token */
export async function checkDomainDns(domain: string, token: string): Promise<DomainDnsResult & { recordsChecked: string[] }> {
  const isWww = domain.startsWith("www.");
  const [txt, cnames, addresses] = await Promise.all([
    settle(dns.resolveTxt(ownershipRecordHost(domain))),
    isWww ? settle(dns.resolveCname(domain)) : Promise.resolve(null),
    isWww ? Promise.resolve(null) : settle(dns.resolve4(domain)),
  ]);
  const result = evaluateDomainDns({
    domain,
    token,
    platformDomain: PLATFORM_DOMAIN,
    platformIp: PLATFORM_IP,
    answers: { txt, cnames, addresses },
  });
  return { ...result, recordsChecked: ["TXT", isWww ? "CNAME" : "A"] };
}
