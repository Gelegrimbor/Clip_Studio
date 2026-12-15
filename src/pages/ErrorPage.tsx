import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { STRINGS } from '../content/strings.en';

interface ErrorPageProps {
  onTryAgain: () => void;
  onStartOver: () => void;
}

export const ErrorPage: React.FC<ErrorPageProps> = ({
  onTryAgain,
  onStartOver,
}) => {
  return (
    <main className="min-h-screen flex items-center justify-center px-[var(--space-md)] py-[var(--space-3xl)] bg-[var(--color-background)] text-[var(--color-foreground)]">
      <section
        role="alert"
        className="max-w-md w-full text-center flex flex-col items-center gap-[var(--space-md)] bg-[var(--color-card)] border border-[var(--color-border)] rounded-[var(--radius-xl)] p-[var(--space-xl)]"
      >
        <div className="w-[var(--touch-target-lg)] h-[var(--touch-target-lg)] rounded-[var(--radius-full)] bg-[var(--color-muted)] text-[var(--color-destructive)] flex items-center justify-center">
          <AlertTriangle
            className="w-[var(--icon-lg)] h-[var(--icon-lg)]"
            aria-hidden="true"
          />
        </div>
        <h1 className="text-[length:var(--text-2xl)] font-[var(--weight-bold)]">
          {STRINGS.errorPage.title}
        </h1>
        <p className="text-[length:var(--text-sm)] text-[var(--color-muted-foreground)]">
          {STRINGS.errorPage.description}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-[var(--space-sm)] pt-[var(--space-xs)]">
          <Button
            variant="primary"
            onClick={onTryAgain}
            icon={
              <RotateCcw
                className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                aria-hidden="true"
              />
            }
          >
            {STRINGS.errorPage.tryAgain}
          </Button>
          <Button variant="secondary" onClick={onStartOver}>
            {STRINGS.errorPage.startOver}
          </Button>
        </div>
      </section>
    </main>
  );
};
