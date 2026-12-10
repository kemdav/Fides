# Fides operations runbook

Use separate Vercel deployments and Supabase projects for staging and production. Give staging its own Redis, server secrets, and mail sink. Restrict staging access and use synthetic data. Keep a stable HTTPS hostname for each environment.

## Error tracking and uptime

1. Create separate Sentry projects for staging and production. Set `SENTRY_DSN` and `ERROR_TRACKING_ENVIRONMENT` (`staging` or `production`) in the corresponding Vercel environment, then redeploy. Give the on-call team access and create issue alerts for new and regressed errors. Route staging alerts to the release team.
2. Verify ingestion and notification delivery from staging using the same transport the app uses. Export the staging DSN into a private terminal and run the command below. Confirm `next.error.smoke-test` appears in the staging project and that the designated recipient receives the alert. Inspect the event to verify it contains a fixed message, timestamp, environment, and optional allowlisted diagnostic code. [Sentry envelope ingestion](https://www.sentry.help/en/articles/13964242-can-i-send-errors-to-sentry-without-using-an-sdk)

   ```sh
   node --experimental-strip-types --input-type=module -e 'import { reportError } from "./src/lib/error-tracking.ts"; process.exitCode = (await reportError(process.env.SENTRY_DSN, "staging", "smoke-test")) ? 0 : 1'
   ```

3. In GitHub repository variables, set `STAGING_HEALTH_URL` and `PRODUCTION_HEALTH_URL` to each deployment's full HTTPS `/api/health` URL. If Vercel Deployment Protection applies, add its project-specific automation secret as the matching `STAGING_HEALTH_BYPASS_SECRET` or `PRODUCTION_HEALTH_BYPASS_SECRET` in GitHub Actions secrets. The check sends it only in the request header and follows no redirects. Run **Fides uptime** manually after merging to the default branch. Both jobs must return HTTP 200 with `status: "ok"` and `service: "fides"`. [Vercel Protection Bypass for Automation](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation)
4. Enable failed GitHub Actions notifications for the operator who owns the scheduled workflow and record its backup owner. Test notification delivery against a controlled staging deployment that temporarily returns 503 on `/api/health`. Keep the probe on the same Vercel project if it uses a bypass secret. Restore the healthy deployment and set `UPTIME_ENABLED=true` once the checks and alert are verified. The workflow runs every five minutes and retries failures twice. Confirm the first scheduled run and verify who receives its failures. GitHub can delay or drop scheduled runs, so monitor missed runs when defining an uptime response target. [GitHub schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) · [Workflow notifications](https://docs.github.com/en/actions/concepts/workflows-and-actions/notifications-for-workflow-runs)

Next.js forwards unexpected server failures reported by `onRequestError`. Handled failures continue to appear in structured application logs. The Sentry transport omits request URLs, headers, bodies, raw exceptions, stacks, and user identifiers. Keep Vercel and Supabase access logs and uncaught exception streams separate unless their fields have been reviewed. This setup does not collect browser errors. The health check verifies process liveness without touching Supabase or Redis. If it passes during an incident, separately check Supabase availability, Redis fallback events, and the mail queue.

## Release database changes

### GitHub environment setup

Create `fides-staging-db` and `fides-production-db` in GitHub Environments. In each environment, set the `SUPABASE_PROJECT_REF` variable and `SUPABASE_DB_URL` secret for that project. Use its direct or session-pooler connection string on port 5432, URL-encode the password, and use TLS with `sslmode=require` or `verify-full` when the runner has the relevant trust configuration. Avoid transaction-pooler URLs. Restrict production to the protected default branch and require an independent production reviewer before adding its database secret. If your GitHub plan does not support this gate, keep production credentials out of Actions and use the operator procedure below. [GitHub environment protections](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

### Stage and promote

1. Use one release commit. Review every forward-only migration and run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run test:db` against an expendable local Supabase stack. Check the SQL for data-locking operations and compatibility with the currently running app. Capture the release SHA. If the current app cannot operate on the new schema, hold app traffic and scheduled writers in a maintenance window until the app and database both pass verification.
2. Run **Fides database migrations** in `preview` mode for staging from the release branch. Compare the pending files with the release. Resolve unexpected history before proceeding. Run `apply` for the same commit with the reviewed SHA and staging backup reference. Deploy that SHA to staging after the workflow verifies migration history. Smoke-test the health route, admin sign-in, tenant isolation, booking, and any affected billing or mail paths using synthetic accounts.
3. Before production, review the [hosted rollout notes](KNOWN-ISSUES.md#waiting-on-the-project-manager-hosting-setup-urgent). In particular, if the access hotfix still exists outside migration history, verify the actual SQL is present and obtain a fresh backup before following the recorded migration repair procedure. Never repair history just to bypass a failed preview.
4. Confirm the production recovery point and Storage backup and record their references in the release ticket. Coordinate Vercel's production promotion so a merge or auto-deploy cannot publish the app before the database is ready. If merging creates a new SHA, verify that SHA in staging first. Run production `preview` from the protected default branch. Review the list, confirm staging tested that SHA, then run `apply` with the previewed SHA and the release ticket or backup reference. The reviewer checks those references before approval. Keep connection strings and private database diagnostics out of the ticket and CI output.
5. Promote the same commit to production. Recheck `/api/health`, login with the provisioned operational test account, smoke-test the affected paths, and review the error and uptime monitors before ending the release window. Record the deployment ID, commit, migrations, backup reference, and verification results.

If a workflow fails during apply, inspect remote history privately before retrying. Earlier migrations may already have committed. Use a reviewed forward fix for database issues. Roll back the app deployment only if the previous app supports the resulting schema. A database restore has a data-loss window and needs incident approval and a write freeze.

### Operator fallback

Use a private terminal and the Supabase CLI v2 with the URL set from the secret store. First match the hostname or pooler user against the target's project ref. The commands below apply only the reviewed pending migrations and omit seed data. Run the same preview for staging first, get the same production approval, and keep its backup and deployment records.

```sh
supabase migration list --db-url "$SUPABASE_DB_URL"
supabase db push --db-url "$SUPABASE_DB_URL" --dry-run
# after comparing the plan with the reviewed release and confirming its backup
supabase db push --db-url "$SUPABASE_DB_URL"
supabase migration list --db-url "$SUPABASE_DB_URL"
supabase db push --db-url "$SUPABASE_DB_URL" --dry-run
```

Never use hosted `db reset` or add `--include-seed`. Use `--include-all` only after explicitly reviewing an older unapplied migration and its ordering. [Supabase migration deployment](https://supabase.com/docs/guides/deployment/database-migrations)

## Back up and rehearse recovery

### Before a release

- In the intended Supabase project, check available backups or PITR and confirm a recovery point meets the incident owner's acceptable data-loss window. Record the UTC timestamp, source ref and app commit. When the available managed backup is too old, take a logical backup before proceeding. Quiesce application and scheduled writers when taking a coordinated database and Storage backup.
- Save a separate encrypted copy of all required Storage buckets, including private application documents and billing uploads. Use the Storage S3 endpoint with a dedicated profile and `aws s3 sync s3://<bucket> <encrypted-backup-directory> --endpoint-url <project-s3-endpoint> --profile <backup-profile> --only-show-errors` for each bucket. Check exit status and reconcile object counts, sizes, and sample checksums against the same recovery point. Supabase database backups contain object metadata only. [Database backups](https://supabase.com/docs/guides/platform/backups) · [Storage downloads](https://supabase.com/docs/guides/storage/management/download-objects)
- For a logical backup, use the Supabase CLI v2 `db dump --db-url "$SOURCE_DB_URL"` with `--role-only`, default schema mode, and `--data-only --use-copy` in separate files. Capture the `supabase_migrations` schema and data separately as shown in the CLI guide. Inventory custom Auth and Storage triggers and policies, Edge Functions, bucket configuration, and integrations. Keep replacement credentials in the secret store. Store backup files and their checksums encrypted with restricted access and a defined retention policy. Keep them out of git, CI artifacts and tickets. [Supabase CLI backup and restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)

### Restore drill

Run the drill before the first production release and repeat quarterly and after major storage or schema changes. Start with a staging backup containing synthetic data. Record start and finish times, actual data-loss window, checks passed, and the owner of any follow-up.

1. Create a fresh isolated target. Confirm its ref is different from staging and production. Leave outbound mail, webhooks, external wrappers, and scheduled jobs disabled. Never directly clone a live database with active outbound extensions into an environment that can reach live systems. If a physical clone cannot prevent external effects before the database starts, use the logical restore procedure and review the dump privately for cron definitions, queued messages, webhook credentials and Vault values before importing. Recreate integrations using target-only credentials and a mail sink. [Supabase restore isolation](https://supabase.com/docs/guides/platform/clone-project)
2. Restore roles, schema and data in order using the Supabase CLI restore guide and `psql --single-transaction --set ON_ERROR_STOP=1`. Restore migration history, required extensions, and custom Auth and Storage policies or triggers according to the guide. Use the documented Vault procedure if encrypted values must be recovered. Keep job activation and outbound delivery disabled until the target has been verified.
3. Restore objects to the correct bucket IDs and keys from the matching Storage backup. Reconcile bucket visibility and policies first, then compare counts and sample checksums. Use a signed download as a permitted fixture user and verify another tenant cannot read the object. Confirm that database records referencing the sampled keys resolve to the restored objects.
4. Deploy the backup's compatible commit to an isolated Vercel target. Supply the restored project's URL and keys at build time and target-only server credentials at runtime. Verify `/api/health`, migration history, table row counts, admin and tenant sign-in, cross-tenant RLS, a booking write, billing reads, and delivery through the mail sink. Use `npm run test:db` only on a disposable fixture target.
5. Compare measured recovery time and data loss against the agreed targets. Record the two recovery points, target ref, test results, and cleanup deadline. After approval, retire the disposable target and expire temporary exports according to retention policy. A real production cutover also requires explicit approval, a write freeze, reconciliation of writes after the recovery point, credential updates, and a verified rollback plan.
