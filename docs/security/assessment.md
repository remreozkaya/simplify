# Simplify security assessment

**NOT READY FOR PRODUCTION** — reviewed against base 3548f6b. This report covers the repository and isolated verification. No deployment, live migration, credential rotation, independent penetration test, provider configuration attestation or compliance certification took place.

## Scope and threat model

The starting inventory contained 397 tracked files including 343 JavaScript and TypeScript sources. The review combined repository-wide automated inventory with targeted manual review of trust boundaries, application configuration, migrations, lockfile, CI and data flows. It does not establish manual coverage of every line, imported academic value or dependency implementation. Provider dashboards, external networks and historical credentials outside accessible Git refs remain unverified.

| Boundary and actor | Assets and decisions |
| --- | --- |
| Anonymous browser, bot or shared campus IP → Next.js proxy | Public login, signup, recovery, callback, legal pages and GET /api/health. No account data in liveness. Origin and method checks, bounded Server Actions, private responses and nonce-based script policy. Broad edge quotas still required. |
| Signed-in or compromised account → server actions | Login, signup, forgot/reset password, logout, profile update, password change, export and deletion. Reject invalid identities and use the provider's user ID. Reauthenticate sensitive changes. Keep privileged deletion server-only. Profile metadata is editable and unsuitable for authorizing resources. |
| Account → GET and PUT /api/academic-records → Supabase | Server verifies user and account consistency. Seven keys cover schedules, selection, generator, transcript, semester, progress and saved curriculum. No user-selected write target. One record per key and owner. RLS for reads and explicit owner predicates in the write RPC. The privileged function requires review on each schema change. |
| Account → authenticated GET /api/itu | branches and courses validate catalogs and semester. course-information checks course identifiers. course-credits accepts at most 500 repeated codes. academic-calendar checks term. curriculum/faculties, programs, plans and [planId] use catalog data, typed inputs and eligibility checks where applicable. No student record belongs in a shared catalog cache. |
| Public data sources → runtime and five import tools | Treat OBS, SIS and the academic calendar as untrusted. Exact HTTPS origins, redirects refused, byte and concurrency limits, parsed catalog caches and bounded fan-out. Missing prerequisite information cannot establish eligibility. No live source testing. |
| Shared device or malicious script → browser | Raw transcript text and planning work run locally. Parsed records sync to the account. Pending recovery copies are account-separated but readable by someone with access to the browser profile. Use device isolation and clear local data on shared devices. CRN bookmarks contain selected numbers and automatically submit and confirm. Run them only on the intended OBS registration page. Saved bookmarks retain their original behavior. |
| Compromised package, contributor or maintainer → CI and hosting | Pinned actions, limited token permissions, no deployment credentials in checks, lockfile integrity, dependency and secret scanning. Enforce reviews, MFA, protected deployments and separation of preview secrets externally. |

## Findings and evidence

Severity is a prioritization of control gaps. Package counts include transitive dependency paths and do not establish application exploitability. Evidence here deliberately excludes attack instructions and sensitive samples.

| ID | Severity and reference | Component and impact | Change and evidence | Status |
| --- | --- | --- | --- | --- |
| S01 | High · CWE-1395 | HTML processing and developer tool dependency advisories, potential resource consumption | package.json, lockfile and packages/domutils-adapter. npm audit went from 9 high and 3 moderate entries to zero. Clean install, parser fixtures and build passed. | Fixed for audited versions |
| S02 | High · CWE-287 | Prior signup instructions permitted unverified address ownership | src/app/auth and signup form now handle pending confirmation and generic duplicate responses. Mock action tests pass. | Open until provider confirmation, SMTP and existing accounts verified |
| S03 | Medium · CWE-613 | Recovery lifetime and session binding, revocation after password changes | src/lib/auth/recovery.ts and account actions. Signed 15-minute proof, verified subject and session, provider sign-out. Tests reject expired, missing, cross-account and cross-session proofs. | Application verified, provider revocation pending |
| S04 | Medium · CWE-862, CWE-362 | Academic write consistency and malformed account documents | New SQL migration, strict PUT schema, bounded payload validation. PGlite owner, cross-user, stale revision, direct grant, cascade and snapshot tests. | Local pass, hosted migration pending |
| S05 | Medium · CWE-352, CWE-400 | Request integrity and resource budgets | src/proxy.ts, Supabase proxy and action budgets. Unit checks for method, duplicates, limits and origin. Local compiled browser checks. | Local pass, distributed limits pending |
| S06 | Medium · CWE-918, CWE-770 | External data processing can consume resources or follow unexpected destinations | src/lib/itu/request.mjs, services and scripts. Synthetic redirect, size, abort, cache and 150-request tests. | Verified in isolation |
| S07 | Medium · CWE-1021, CWE-693 | Framing, script execution and unintended registration actions | next.config.ts, layout, proxy and calendar/planActions.ts. Two distinct CSP nonces, denied framing, no observed CSP errors on tested pages. The restored bookmarklet has no origin check and may submit an unintended form. | CSP tested locally. Automatic submission verified on a fixture. Registration risk remains open. |
| S08 | Medium · CWE-16 | Repository and deployment control drift | .github/workflows/ci.yml, Dependabot and production dependency gate. YAML parse and local checks. | Branch rules and external alert routing pending |
| S09 | Low · CWE-922 | Residual local academic recovery data on shared devices | Recovery isolation and cleanup verified by browser tests. Data remains unencrypted in browser storage. | Residual risk, review retention and shared-device policy |
| S10 | Informational · CWE-798 review | Accessible Git history | One historical storage-label match reviewed, excluded by exact commit, rule, file and line only. Redacted Gitleaks rerun passed. | No confirmed secret in scanned material |

No confirmed Critical finding in this scope. S02 remains a release blocker. This assessment does not rule out undiscovered issues.

The initial CodeQL run reported five High warnings in test-only markup assertions and one Medium warning in bookmarklet construction. The test assertions now read parsed DOM text. Validated CRN digits are embedded in a restricted Base64 alphabet and decoded as data. Base64 provides no confidentiality. CI also evaluates SARIF severity after upload and blocks High and Critical results.

## Standards and verification

The review uses [OWASP Top 10 2025](https://owasp.org/Top10/), [API Top 10 2023](https://owasp.org/API-Security/), [WSTG stable 4.2](https://owasp.org/www-project-web-security-testing-guide/), [CWE Top 25](https://cwe.mitre.org/top25/), [NIST SSDF](https://csrc.nist.gov/projects/ssdf) and [CIS Controls v8.1](https://www.cisecurity.org/controls) for prioritization. New passwords require 15 characters in the application, following [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html). Legacy login remains available.

Selected [ASVS 5.0.0](https://owasp.org/www-project-application-security-verification-standard/) controls through Level 2 are mapped below. Unlisted requirements remain unassessed. These are local evidence statements.

| Requirements | Evidence and remaining work |
| --- | --- |
| 3.3.1–4, 3.4.3 | Partial. HttpOnly, Secure in production, SameSite and CSP tests. Cookie prefixes, full browser coverage and CDN behavior remain to verify. Inline styles remain necessary for interactive layouts. |
| 4.1.1, 4.1.3 | Partial. JSON contract checks. Trusted ingress must replace client IP headers and prevent direct origin access. |
| 6.1.1, 6.2.1, 6.2.5, 6.2.9 | Local password and budget tests. Provider password limits, breached-password screening, mailbox ownership and bot controls remain external. |
| 7.2.1, 7.2.4 | Partial. Backend identity and recovery proofs tested. Verify real refresh, revocation and session durations. |
| 8.1.1–2, 8.2.1–3, 8.3.1 | Local owner-only operations and field allowlists verified for tested actions. Recheck actual roles, RPC, Auth metadata and hosted policies after migration. |
| V1, V2, V12–16 | Partial coverage of encoding, validation, transport, configuration, privacy, dependencies and logs. Provider TLS, retention, backups and alert exercises remain open. |

No application file uploads, Docker deployment, app-admin login, custom password hash store or application OAuth authorization server were identified. Supabase administration and GitHub privileges require separate protection.

## Local verification record

114 files and 1,265 Vitest tests passed on the final SQL and application changes. The local production-mode build, typecheck, lint, license check, dependency audit and four Chrome suites passed. Compiled public pages used TR and EN. Academic, account and calendar browser suites used synthetic fixtures. The two local duplicate files outside Git were excluded. The PGlite snapshot exercise covers academic rows in isolation. It does not prove full provider disaster recovery or concurrent multi-connection behavior.

The lockfile CycloneDX inventory contained 548 components. A two-export local adapter retains Cheerio's older predicate API while sourcing patched domutils 4.2.0. Revisit overrides for css-what 8.1.0, parse5 8.1.1 and domutils on every Cheerio update. Keep tracking the transitive whatwg-encoding deprecation. The production readiness command still rejects missing operator facts, reviews and credentials. Follow the [operations checklist](operations.md).
