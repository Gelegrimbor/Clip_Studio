import React from 'react';
import { Loader2 } from 'lucide-react';

interface SpinnerProps {
  label?: string;
  className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ label, className = '' }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-[var(--space-sm)] text-[var(--color-foreground)] ${className}`}
    >
      <Loader2
        className="w-[var(--icon-md)] h-[var(--icon-md)] text-[var(--color-primary)] cs-spin shrink-0"
        aria-hidden="true"
      />
      {label && (
        <span className="text-[length:var(--text-sm)] text-[var(--color-muted-foreground)]">
          {label}
        </span>
      )}
    </div>
  );
};
