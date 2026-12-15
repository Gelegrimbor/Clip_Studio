import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './Button';
import { Card } from './Card';
import { STRINGS } from '../../content/strings.en';

interface ErrorStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  secondaryAction?: React.ReactNode;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title,
  message,
  onRetry,
  retryLabel = STRINGS.common.retry,
  secondaryAction,
}) => {
  return (
    <Card
      role="alert"
      className="flex flex-col items-center justify-center text-center gap-[var(--space-md)] py-[var(--space-xl)]"
    >
      <div className="w-[var(--touch-target-lg)] h-[var(--touch-target-lg)] rounded-[var(--radius-full)] bg-[var(--color-muted)] text-[var(--color-destructive)] flex items-center justify-center border border-[var(--color-border)]">
        <AlertTriangle className="w-[var(--icon-md)] h-[var(--icon-md)]" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-[var(--space-xs)] max-w-sm">
        <h2 className="text-[length:var(--text-lg)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
          {title}
        </h2>
        <p className="text-[length:var(--text-sm)] text-[var(--color-muted-foreground)]">
          {message}
        </p>
      </div>
      {(onRetry || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-[var(--space-sm)]">
          {onRetry && (
            <Button
              variant="primary"
              onClick={onRetry}
              icon={<RotateCcw className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />}
            >
              {retryLabel}
            </Button>
          )}
          {secondaryAction}
        </div>
      )}
    </Card>
  );
};
