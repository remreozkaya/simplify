import { recoveryProof } from "@/lib/auth/recovery";
import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import {
  RECOVERY_COOKIE,
  RECOVERY_MAX_AGE,
  secureCookieOptions,
} from "@/lib/auth/cookies";
import { getSafeAuthCallbackPath } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";

const EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function failurePath(nextPath: string) {
  return nextPath.startsWith("/reset-password")
    ? "/reset-password?error=invalid"
    : "/login";
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const nextPath = getSafeAuthCallbackPath(url.searchParams.get("next"));
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const rawType = url.searchParams.get("type") as EmailOtpType | null;

  const resetting = nextPath.startsWith("/reset-password");
  const invalid = () => NextResponse.redirect(new URL(failurePath(nextPath), url.origin));
  try {
    const supabase = await createClient({ remember: false });
    let recoveryUserId: string | undefined;

    if (code) {
      const flowId = url.searchParams.get("sb_flow_id");
      const { data, error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
      if (error) return invalid();
      // Supabase returns the PKCE verifier's redirect type at runtime.
      if ("redirectType" in data && data.redirectType === "recovery") recoveryUserId = data.user.id;
    } else if (tokenHash && rawType && EMAIL_OTP_TYPES.has(rawType)) {
      if (resetting !== (rawType === "recovery")) return invalid();
      const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: rawType });
      if (error) return invalid();
      if (rawType === "recovery") recoveryUserId = data.user?.id;
    } else {
      return invalid();
    }

    const cookieStore = await cookies();
    if (resetting && recoveryUserId) {
      try {
        const claims = (await supabase.auth.getClaims()).data?.claims;
        if (claims?.sub === recoveryUserId && typeof claims.session_id === "string" && claims.session_id) {
          const proof = await recoveryProof(recoveryUserId, claims.session_id);
          cookieStore.set(RECOVERY_COOKIE, proof, secureCookieOptions(RECOVERY_MAX_AGE));
          return NextResponse.redirect(new URL(nextPath, url.origin));
        }
      } catch {
        // Fall through and discard the temporary session if proof issuance failed.
      }
    }

    cookieStore.delete(RECOVERY_COOKIE);
    await supabase.auth.signOut({ scope: "local" });
    if (resetting || recoveryUserId) return invalid();
    return NextResponse.redirect(new URL(nextPath, url.origin));
  } catch {
    return invalid();
  }
}
