import React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string | null;
  hint?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  hint,
  id,
  className = '',
  ...rest
}) => {
  const inputId = id || `input-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  return (
    <div className="flex flex-col gap-[var(--space-xs)]">
      <label
        htmlFor={inputId}
        className="text-[length:var(--text-sm)] font-[var(--weight-medium)] text-[var(--color-foreground)]"
      >
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={Boolean(error) || undefined}
        className={`w-full min-h-[var(--touch-target)] px-[var(--space-md)] py-[var(--space-sm)] bg-[var(--color-muted)] text-[var(--color-foreground)] text-[length:var(--text-base)] rounded-[var(--radius-md)] border ${
          error ? 'border-[var(--color-destructive)]' : 'border-[var(--color-border)]'
        } focus:border-[var(--color-ring)] cs-focus-ring transition-[border-color] duration-[var(--duration-fast)] disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        {...rest}
      />
      {hint && !error && (
        <span className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
          {hint}
        </span>
      )}
      {error && (
        <span
          role="alert"
          className="text-[length:var(--text-xs)] text-[var(--color-destructive)]"
        >
          {error}
        </span>
      )}
    </div>
  );
};
