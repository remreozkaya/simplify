"use client";

import { useActionState, useEffect, useRef } from "react";
import { changePasswordAction } from "@/app/(app)/profile/actions";
import AuthMessage from "@/components/auth/AuthMessage";
import PasswordInput from "@/components/auth/PasswordInput";
import SubmitButton from "@/components/auth/SubmitButton";
import { useLanguage } from "@/lib/i18n/client";
import { INITIAL_PASSWORD_ACTION_STATE } from "@/lib/profile/actionState";

export default function PasswordSection({
  canChangePassword,
}: {
  canChangePassword: boolean;
}) {
  const { t } = useLanguage();
  const [state, action] = useActionState(
    changePasswordAction,
    INITIAL_PASSWORD_ACTION_STATE,
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state.status]);

  if (!canChangePassword) {
    return (
      <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        {t("profile.managedPassword")}
      </p>
    );
  }

  return (
    <form ref={formRef} action={action} className="space-y-4" noValidate>
      <AuthMessage
        message={state.message}
        tone={state.status === "success" ? "success" : "error"}
      />
      <PasswordInput
        id="current-password"
        name="currentPassword"
        label={t("profile.currentPassword")}
        autoComplete="current-password"
        error={state.fieldErrors?.currentPassword}
      />
      <PasswordInput
        id="profile-new-password"
        name="newPassword"
        label={t("profile.newPassword")}
        autoComplete="new-password"
        error={state.fieldErrors?.newPassword}
        hint={t("profile.passwordHint")}
      />
      <PasswordInput
        id="profile-confirm-password"
        name="confirmPassword"
        label={t("profile.confirmPassword")}
        autoComplete="new-password"
        error={state.fieldErrors?.confirmPassword}
      />
      <div className="max-w-xs">
        <SubmitButton
          label={t("profile.savePassword")}
          pendingLabel={t("profile.changingPassword")}
        />
      </div>
    </form>
  );
}
