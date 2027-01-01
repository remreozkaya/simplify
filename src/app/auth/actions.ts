"use server";

import { validRecovery } from "@/lib/auth/recovery";
import { createBudget, securityEvent } from "@/lib/security/budget";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createAuthCallbackUrl } from "@/lib/auth/config";
import {
  RECOVERY_COOKIE,
  REMEMBER_COOKIE,
  REMEMBER_MAX_AGE,
  secureCookieOptions,
} from "@/lib/auth/cookies";
import {
  classifyAuthError,
  getLoginErrorMessage,
} from "@/lib/auth/errors";
import { getSafeNextPath } from "@/lib/auth/redirects";
import type { AuthActionState } from "@/lib/auth/types";
import {
  emailOnlySchema,
  getFieldErrors,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/server";

const allowLogin = createBudget(12);
const allowSignup = createBudget(5);
const allowReset = createBudget(4);

function limited() {
  securityEvent("limited");
  return { status: "error" as const, message: "Too many requests. Please wait before trying again." };
}

function unexpectedMessage(action: string) {
  return `Unable to ${action} right now. Try again.`;
}

function clearLocalAuthCookies(cookieStore: Awaited<ReturnType<typeof cookies>>) {
  cookieStore
    .getAll()
    .filter(
      ({ name }) => name.startsWith("sb-") && name.includes("-auth-token"),
    )
    .forEach(({ name }) => cookieStore.delete(name));
}

export async function loginAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    remember: formData.get("remember") === "on",
    next: formData.get("next")?.toString(),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const { email, password, remember, next } = parsed.data;
  if (!allowLogin(email.toLowerCase())) return limited();
  let result;

  try {
    const supabase = await createClient({ remember });
    result = await supabase.auth.signInWithPassword({ email, password });

    if (!result.error && !result.data.user.email_confirmed_at) {
      await supabase.auth.signOut({ scope: "local" });
      return { status: "error", message: getLoginErrorMessage("unverified") };
    }
  } catch {
    return { status: "error", message: unexpectedMessage("sign in") };
  }

  if (result.error) {
    securityEvent("auth_failure");
    return { status: "error", message: getLoginErrorMessage(classifyAuthError(result.error)) };
  }

  return finishSignIn(remember, getSafeNextPath(next));
}

async function finishSignIn(remember: boolean, destination: string): Promise<never> {
  const cookieStore = await cookies();
  cookieStore.delete(RECOVERY_COOKIE);
  cookieStore.set(
    REMEMBER_COOKIE,
    remember ? "1" : "0",
    secureCookieOptions(remember ? REMEMBER_MAX_AGE : undefined),
  );
  revalidatePath("/", "layout");
  redirect(destination);
}

export async function signupAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signupSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const { email, password } = parsed.data;
  if (!allowSignup(email.toLowerCase())) return limited();

  try {
    const supabase = await createClient({ remember: false });
    const { data, error } = await supabase.auth.signUp({
      email, password, options: { emailRedirectTo: createAuthCallbackUrl("/login") },
    });

    if (error && classifyAuthError(error) === "rate_limited") {
      return {
        status: "error",
        message: "Too many requests. Please wait before trying again.",
      };
    }

    if ((!error && !data.session) || error?.code === "user_already_exists" || error?.code === "email_exists") {
      return { status: "success", message: "Check your inbox for a confirmation link or sign in if you already have an account." };
    }
    if (error || !data.session?.user.email_confirmed_at) {
      if (data.session) await supabase.auth.signOut({ scope: "local" });
      return { status: "error", message: unexpectedMessage("create your account") };
    }
  } catch {
    return { status: "error", message: unexpectedMessage("create your account") };
  }

  return finishSignIn(false, "/");
}

export async function forgotPasswordAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = emailOnlySchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter a valid email address.",
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  if (!allowReset(parsed.data.email.toLowerCase())) return limited();
  try {
    const supabase = await createClient({ remember: false });
    const { error } = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      { redirectTo: createAuthCallbackUrl("/reset-password") },
    );
    if (error && classifyAuthError(error) !== "rate_limited") {
      return {
        status: "error",
        message: unexpectedMessage("send a reset link"),
      };
    }
  } catch {
    return {
      status: "error",
      message: unexpectedMessage("send a reset link"),
    };
  }

  return {
    status: "success",
    message:
      "If an account exists for this email, a password reset link has been sent.",
  };
}

export async function resetPasswordAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  const cookieStore = await cookies();
  const proof = cookieStore.get(RECOVERY_COOKIE)?.value;
  if (!proof) {
    return {
      status: "error",
      message: "This password reset link is invalid or has expired.",
    };
  }

  try {
    const supabase = await createClient({ remember: false });
    const { data: userData, error: userError } = await supabase.auth.getUser();
    const claims = userData.user && !userError ? (await supabase.auth.getClaims()).data?.claims : null;
    if (!userData.user || claims?.sub !== userData.user.id ||
        !await validRecovery(proof, userData.user.id, claims.session_id)) {
      cookieStore.delete(RECOVERY_COOKIE);
      return {
        status: "error",
        message: "This password reset link is invalid or has expired.",
      };
    }

    const { error } = await supabase.auth.updateUser({
      password: parsed.data.password,
    });
    if (error) {
      const kind = classifyAuthError(error);
      return {
        status: "error",
        message:
          kind === "expired"
            ? "This password reset link is invalid or has expired."
            : unexpectedMessage("update your password"),
      };
    }

    await revoke(supabase);
  } catch {
    return {
      status: "error",
      message: unexpectedMessage("update your password"),
    };
  }

  securityEvent("password_changed");
  cookieStore.delete(RECOVERY_COOKIE);
  cookieStore.delete(REMEMBER_COOKIE);
  clearLocalAuthCookies(cookieStore);
  revalidatePath("/", "layout");
  redirect("/reset-password?updated=1");
}

async function revoke(supabase: Awaited<ReturnType<typeof createClient>>) {
  try {
    if ((await supabase.auth.signOut()).error) securityEvent("revocation_failed");
  } catch {
    securityEvent("revocation_failed");
  }
}

export async function logoutAction() {
  try {
    const supabase = await createClient();
    await revoke(supabase);
  } catch {
    // Provider availability must not prevent local logout and its redirect.
    // Auth cookies are removed below even when remote session revocation fails.
  } finally {
    const cookieStore = await cookies();
    cookieStore.delete(REMEMBER_COOKIE);
    cookieStore.delete(RECOVERY_COOKIE);
    clearLocalAuthCookies(cookieStore);
    revalidatePath("/", "layout");
  }
  redirect("/login");
}
