import type { AuthFieldErrors } from "@/lib/auth/validation";

export type AuthActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: AuthFieldErrors;
};

export const INITIAL_AUTH_STATE: AuthActionState = { status: "idle" };
