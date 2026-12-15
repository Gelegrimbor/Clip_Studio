import React from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-primary)] text-[var(--color-on-primary)] border border-transparent rounded-[var(--radius-lg)] hover:opacity-90 active:brightness-90',
  secondary:
    'bg-[var(--color-card)] text-[var(--color-foreground)] border border-[var(--color-border-strong)] rounded-[var(--radius-md)] hover:border-[var(--color-ring)] hover:opacity-90 active:brightness-90',
  ghost:
    'bg-transparent text-[var(--color-foreground)] border border-transparent rounded-[var(--radius-md)] hover:bg-[var(--color-muted)] active:brightness-90',
  destructive:
    'bg-[var(--color-destructive)] text-[var(--color-on-destructive)] border border-transparent rounded-[var(--radius-md)] hover:opacity-90 active:brightness-90',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[var(--touch-target)] px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)]',
  md: 'min-h-[var(--touch-target)] px-[var(--space-lg)] py-[var(--space-sm)] text-[length:var(--text-sm)]',
  lg: 'min-h-[var(--touch-target-lg)] px-[var(--space-xl)] py-[var(--space-sm)] text-[length:var(--text-base)]',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  icon,
  children,
  className = '',
  type = 'button',
  ...rest
}) => {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-[var(--space-sm)] font-[var(--weight-semibold)] whitespace-nowrap shrink-0 transition-[opacity,border-color,background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-standard)] cs-focus-ring ${
        VARIANT_CLASSES[variant]
      } ${SIZE_CLASSES[size]} ${
        isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer active:scale-[0.98]'
      } ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2
          className="w-[var(--icon-sm)] h-[var(--icon-sm)] cs-spin shrink-0"
          aria-hidden="true"
        />
      ) : (
        icon
      )}
      {children && <span>{children}</span>}
    </button>
  );
};
