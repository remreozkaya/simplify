"use client";

import { useFormStatus } from "react-dom";

type SubmitButtonProps = {
  label: string;
  pendingLabel: string;
};

export default function SubmitButton({
  label,
  pendingLabel,
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="ui-action h-12 w-full active:translate-y-px"
    >
      {pending ? (
        <span
          className="size-4 animate-spin rounded-full border-2 border-on-primary/35 border-t-on-primary"
          aria-hidden="true"
        />
      ) : null}
      {pending ? pendingLabel : label}
    </button>
  );
}
