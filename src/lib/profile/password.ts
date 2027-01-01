import { z } from "zod";

import { passwordSchema } from "@/lib/auth/validation";

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required.").max(128, "Password must contain no more than 128 characters."),
  newPassword: passwordSchema,
  confirmPassword: z.string().max(128, "Password must contain no more than 128 characters."),
}).superRefine((value, context) => {
  if (value.newPassword !== value.confirmPassword) {
    context.addIssue({ code: "custom", path: ["confirmPassword"], message: "Passwords do not match." });
  }
  if (value.currentPassword && value.newPassword === value.currentPassword) {
    context.addIssue({ code: "custom", path: ["newPassword"], message: "New password must be different from your current password." });
  }
});

export function providerSupportsPassword(appMetadata: Record<string, unknown>) {
  const providers = appMetadata.providers;
  return appMetadata.provider === "email" || (Array.isArray(providers) && providers.includes("email"));
}
