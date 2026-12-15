import React from 'react';

export interface SliderProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  valueLabel: string;
  hint?: string;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  valueLabel,
  hint,
  id,
  className = '',
  ...rest
}) => {
  const sliderId = id || `slider-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  return (
    <div className="flex flex-col gap-[var(--space-sm)]">
      <div className="flex items-center justify-between gap-[var(--space-sm)]">
        <label
          htmlFor={sliderId}
          className="text-[length:var(--text-sm)] font-[var(--weight-semibold)] text-[var(--color-foreground)]"
        >
          {label}
        </label>
        <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] bg-[var(--color-muted)] px-[var(--space-sm)] py-[var(--space-2xs)] rounded-[var(--radius-full)]">
          {valueLabel}
        </span>
      </div>
      <input
        id={sliderId}
        type="range"
        className={`cs-slider ${className}`}
        {...rest}
      />
      {hint && (
        <span className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
          {hint}
        </span>
      )}
    </div>
  );
};
