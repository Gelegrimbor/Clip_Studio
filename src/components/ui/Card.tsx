import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  selected?: boolean;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  selected = false,
  interactive = false,
  className = '',
  children,
  ...rest
}) => {
  return (
    <div
      className={`bg-[var(--color-card)] text-[var(--color-card-foreground)] rounded-[var(--radius-lg)] p-[var(--space-lg)] transition-[border-color,background-color] duration-[var(--duration-fast)] ease-[var(--ease-standard)] ${
        selected
          ? 'border-[length:var(--border-thick)] border-[var(--color-ring)]'
          : 'border border-[var(--color-border)]'
      } ${
        interactive
          ? 'cursor-pointer hover:border-[var(--color-border-strong)] cs-focus-ring'
          : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
