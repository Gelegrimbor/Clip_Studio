import React from 'react';
import { SearchX } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { STRINGS } from '../content/strings.en';

interface NotFoundPageProps {
  onBackToStart: () => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ onBackToStart }) => {
  return (
    <main className="flex-1 flex items-center justify-center px-[var(--space-md)] py-[var(--space-3xl)]">
      <section className="max-w-md w-full text-center flex flex-col items-center gap-[var(--space-md)]">
        <div className="w-[var(--touch-target-lg)] h-[var(--touch-target-lg)] rounded-[var(--radius-xl)] bg-[var(--color-card)] border border-[var(--color-border)] text-[var(--color-secondary)] flex items-center justify-center">
          <SearchX className="w-[var(--icon-lg)] h-[var(--icon-lg)]" aria-hidden="true" />
        </div>
        <span className="cs-mono text-[length:var(--text-sm)] text-[var(--color-secondary)]">
          {STRINGS.notFound.code}
        </span>
        <h1 className="text-[length:var(--text-3xl)] font-[var(--weight-bold)]">
          {STRINGS.notFound.title}
        </h1>
        <p className="text-[length:var(--text-base)] text-[var(--color-muted-foreground)]">
          {STRINGS.notFound.description}
        </p>
        <Button variant="primary" size="lg" onClick={onBackToStart}>
          {STRINGS.notFound.backToStart}
        </Button>
      </section>
    </main>
  );
};
