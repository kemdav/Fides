## what and why

<!-- lowercase, short: what changed and why -->

## how it was checked

<!-- commands run, screens opened (desktop and 390px), anything not covered -->

## review checklist

From [ARCHITECTURE section 13](../docs/ARCHITECTURE.md#13-review-checklist-copy-into-the-pr-template). Tick what applies, strike out what does not.

- [ ] Entry file only authenticates, validates, calls a service, returns `ActionResult`.
- [ ] Input parsed by a zod schema; no `FormData`/body fields read in services.
- [ ] Uses `resolveTenantAccess` (or the admin guard); no tenant id taken from the client without it.
- [ ] No Supabase call outside `queries.ts` (and generated types used).
- [ ] New table or RPC: RLS/guard + policies + indexes in the same migration, `anon` execute revoked where needed.
- [ ] Public endpoint or form: rate limited.
- [ ] Errors mapped to `ErrorCode`; no internal details leaked; no personal data logged.
- [ ] Shared UI reused (see FRONTEND); tokens not hex; checked at 390px.
- [ ] No `any`, `@ts-ignore`, `!` assertions or `as unknown as`; boundary data is parsed, row types are generated.
- [ ] Exported functions have explicit return types; results are discriminated unions.
- [ ] Tests added or updated; lint, typecheck and tests pass.
- [ ] `docs/KNOWN-ISSUES.md` updated for anything fixed or found.
