# Security operations and release gates

Use the [assessment](assessment.md) and [privacy operations](../legal/OPERATIONS.md) together. Record evidence, owner and date privately for each gate. A failed or unknown mandatory gate blocks public deployment. Do not store sensitive evidence in this repository.

## Repeatable verification

Use an isolated checkout with Node 24 and current Chrome, without production credentials. Use synthetic fixtures only. Do not run the live OBS suite, importers or network audits against university services.

```sh
npm ci --ignore-scripts
npm run licenses:check
npm run security:dependencies
npm sbom --package-lock-only --sbom-format=cyclonedx > "$TMPDIR/simplify-sbom.json"
gitleaks git --no-banner --redact=100 --log-opts="--all" .
npm run lint
npm run typecheck
npm run test:run
npm run build
npm run test:browser
```

Run the compiled app on 127.0.0.1 port 3122 with `npm start -- --hostname 127.0.0.1 --port 3122`. In a second shell run `node tests/i18n/browser/verify.mjs` with the default local base URL. Stop the local server. Check provider-enforced controls in separate, authorized staging using two disposable identities. For every release retain the commit, results, dependency inventory and reviewer decision. Track failed checks through remediation and repeat verification.

### Local Supabase account test

In a disposable Supabase CLI project, copy the repository migrations into the empty migrations directory before starting the stack. Isolate the network, verify only loopback is reachable, and use a local mail sink. Enable the email provider. From the disposable project run the following with the absolute path to this checkout.

```sh
supabase status -o json | node /path/to/simplify/tests/academic/local-supabase.mjs
```

Pipe directly without logging the CLI output. The script accepts only local ports 54321 and 55321 on 127.0.0.1. It creates two synthetic confirmed accounts, signs each in, saves distinct records under the same key and checks visibility. It deletes one account, checks cascading removal and checks the surviving record, then cleans up. Destroy the disposable stack after the run even if cleanup fails. This does not exercise hosted email delivery or verify the production database.

## Release checklist

- [ ] Protect main with required review, status checks for verify, secrets and codeql, and a code scanning rule blocking High and Critical findings. Require current checks on merge. Prohibit bypass, deletion and force pushes. Review any scanner exceptions and block unresolved High or Critical issues regardless of CI status. Enable private vulnerability reporting, secret push protection, Dependabot notifications and MFA for maintainers. Do not expose production secrets to previews or pull requests.
- [ ] Use separate production and staging Supabase projects. Set explicit HTTPS NEXT_PUBLIC_SITE_URL and NEXT_PUBLIC_SUPABASE_URL and the project's publishable key. Store SUPABASE_SECRET_KEY for server-only deletion and an independent RECOVERY_SIGNING_KEY of 32 cryptographically random bytes encoded in base64 in the deployment secret store. Never put privileged credentials in a public variable, commit, log or chat. Restrict secret access to the runtime that needs it. Inspect compiled public assets and disable browser source maps and debug routes.
- [ ] Require verified email, production SMTP, exact callback allowlists, no anonymous sign-in and provider-side password policy aligned with the app. Verify ownership of accounts created under automatic confirmation. Confirm delivery, PKCE recovery in the original browser, expiry, replay denial, sign-out, rotation and other-device invalidation. Test direct provider account changes and enable secure password changes with appropriate reauthentication. Review [Supabase session behavior](https://supabase.com/docs/guides/auth/sessions) including already-issued access tokens, [password protections](https://supabase.com/docs/guides/auth/password-security) and [service quotas](https://supabase.com/docs/guides/auth/rate-limits). Require administrator MFA and individual access.
- [ ] Back up first. Apply pending migrations in order to staging, using the intended migration owner. Review the fixed search path, explicit owner predicates and grants on save_academic_record. Ensure authenticated users can select their own records and call the RPC only. Deny anonymous access and direct writes. Check existing rows before validating academic_payload_shape with ALTER TABLE VALIDATE CONSTRAINT. Preserve inconsistent rows privately for recovery. The RPC checks envelopes, keys and size. Full nested academic validation occurs at the application boundary. Test two concurrent database connections, stale revisions, profile, grade, schedule, double-major, minor, export, reset and deletion. Repeat approved changes in production only after staging sign-off.
- [ ] Enforce TLS, restrict direct origin and database access, use private networking and pooled database limits where available, check encryption at rest and use isolated non-root processes if self-hosting. Configure request and connection deadlines, CPU and memory ceilings, and managed edge DDoS protection. Forward the canonical HTTPS host and origin. Never cache authenticated HTML, RSC responses, callbacks, cookies or API responses at the CDN. Preserve CSP, HSTS, X-Frame-Options, Permissions-Policy, nosniff and Referrer-Policy. Verify both languages, fresh nonces, navigation, exports and CRN drag behavior in a modern browser. Replace old bookmarklets.
- [ ] Tune distributed provider and ingress limits with synthetic staging traffic. App budgets per minute per instance are 12 logins, 5 signups and 4 reset emails per normalized address, 6 password changes and 6 deletion attempts per user. Authenticated APIs allow 600 reads, 90 curriculum lookups and 120 writes in separate buckets. On Vercel production the proxy uses [the platform-provided client IP](https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for) with system environment variables enabled. On other hosts only set TRUST_SIMPLIFY_INGRESS=1 if all requests pass through a trusted edge that strips and replaces x-simplify-client-ip with one validated IP. This adds a coarse 600 writes or callbacks per IP per minute. Keep shared university networks usable. Use edge challenges for anomalies, review 429s, and adjust after measuring. Process restarts, eviction and multiple instances make local counters insufficient for distributed enforcement.
- [ ] Review necessary profile fields, device recovery retention, cookies, deletion, provider agreements, transfers, legal bases, licenses and university permissions. Obtain qualified KVKK and applicable GDPR review. Complete verified facts and reviews in src/lib/legal/operator.json. Configure alert recipients and the SIMPLIFY_SITE_URL uptime variable. Run `npm run legal:check` and use `npm run build:production` for the production build. Require a successful release review before allowing deployment.

## Detection and incident response

1. Route aggregate edge status, provider auth and database audit events and application security events to an access-restricted sink. Exclude request bodies, callback query strings, raw IPs, identifiers, passwords, cookie values, tokens and student data. Verify platform logs separately. Record retention and deletion dates. Local warnings are sampled. Use provider counters for totals.
2. Page the named on-call owner on revocation failure, unexpected administrative change, backup failure or suspected exposure. Investigate sustained changes in 401, 403, 429, 5xx, latency, upstream failures, CPU and pool saturation against the normal academic cycle. Test delivery and escalation to a deputy in staging.
3. Open a private incident record with UTC times, affected releases, observed indicators and data scope. Preserve minimal evidence and integrity metadata in restricted storage. Record access and custody. Involve the privacy lead early for notification decisions and deadlines.
4. Isolate affected deployments or disable the impacted operation. With explicit incident authority revoke affected sessions, rotate compromised credentials at the issuer, update the secret store, redeploy trusted builds and confirm old credentials fail. Changing the recovery key invalidates outstanding recovery proofs. Account for token lifetime and previously distributed assets.
5. Patch and retest, restore if needed, verify isolation and deletion state, then resume gradually with monitoring. Document root cause, timeline, notification decisions and dated prevention tasks. Add a regression test and close only after verification.

## Backup and restoration

CI also runs `bash tests/academic/restore.sh` on a disposable Linux runner with PostgreSQL server and client tools. It initializes a separate temporary cluster with TCP disabled, installs synthetic auth roles and the migrations, takes a custom-format dump and restores it into another database. It compares the rows, checks owner visibility and grants, and runs two competing writes through separate connections. Never provide hosted credentials or a production dump to CI. Hosted Auth configuration, external keys and actual recovery times still need a provider-level drill.

- Assign an owner and approver. Agree recovery point and time objectives with the operator. Verify provider backup coverage for Auth, public schema, records, migrations, functions, policies and grants. Document separate SMTP and runtime configuration recovery. Encrypt backups, restrict access independently of deployment credentials and retain only for approved periods.
- Before a migration and on a recurring schedule check backup age, integrity and restore privileges. Restore a synthetic staging snapshot to a new isolated project with outbound email, jobs and public access disabled. Keep keys environment-specific. Never overwrite the active project in a drill.
- Compare schema versions, counts, revisions, sample values and constraints against the snapshot. Recheck owner reads and writes, anonymous denial, stale updates, deletion cascades and both language flows. Reconcile post-snapshot deletions before reconnecting clients. Measure actual data loss and recovery time, record approval privately, destroy temporary copies under retention policy and repeat on failure.
- In a real incident preserve the affected database and obtain explicit cutover approval. Switch only after verification and prepare rollback to the preserved environment if validation fails. A passing embedded database test does not complete this gate.
