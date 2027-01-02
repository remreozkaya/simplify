# Production provider handoff

Vercel and Resend are the selected providers. Confirm actual processing locations, subprocessors and agreements before completing the privacy fields. The function region alone does not establish all storage, support or CDN locations.

## Vercel

Import the Simplify repository as Next.js. Use Node 24 and keep the repository build settings. Functions target Frankfurt (fra1) near the existing Supabase database. The production command checks release facts and dependencies. Previews must have their own non-production Supabase project and credentials. Never link a preview to the live database. Disable automatic promotion until the release checklist passes.

Set the exact canonical HTTPS origin without a trailing slash as NEXT_PUBLIC_SITE_URL. Use the project's URL and publishable key in the two matching public variables from .env.example. Set SUPABASE_SECRET_KEY and a new independent RECOVERY_SIGNING_KEY as sensitive production-only values in Vercel. Never reuse the developer identity or backup key. Update the Supabase Site URL and allow the exact /auth/callback path. Check cookie behavior and CSP after deployment. Set SIMPLIFY_SITE_URL in GitHub only when the site is live.

## Supabase Auth and Resend

Verify a dedicated sending subdomain in Resend using its exact DNS records. Create a sending-only key restricted to that domain. In Supabase Auth → Emails → SMTP Settings use smtp.resend.com, port 465, user resend and the sending key as password. Use Simplify as sender name and a verified sender address. Keep this key out of the app and Git. See [Resend setup](https://resend.com/docs/send-with-supabase-smtp). Disable click tracking on authentication messages. The built-in Supabase mailer is not a substitute because it only reaches organization team members. Record the result in the authEmailDelivery review flag. Check rate limits and exercise signup, confirmation and password recovery with disposable accounts in staging before launch.

## Off-site backups

The private backup workflow is operated separately from this public app. It targets a consistent snapshot of academic records, account metadata and identities. It excludes sessions, MFA factors, storage objects and server settings. Before enabling real data, approve the processing location and retention policy, verify the read-only database connection, test recovery and keep the decryption identity separately offline. A synthetic drill does not establish recoverability of the hosted database.
