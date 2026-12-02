'use client';

import { useFormStatus } from 'react-dom';

/** Submit button for server-action forms: shows a spinner and its own text while the action runs. */
export function Submit({ children, pending: pendingText, disabled, ...rest }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { pending?: string }) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} type="submit" disabled={disabled || pending} aria-busy={pending || undefined}>
      {pending && <span className="spin-sm" aria-hidden />}
      {pending ? (pendingText ?? children) : children}
    </button>
  );
}
