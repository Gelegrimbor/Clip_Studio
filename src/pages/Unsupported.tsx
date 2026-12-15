import React from 'react';
import { MonitorX } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { STRINGS } from '../content/strings.en';

interface UnsupportedPageProps {
  missingApis: string[];
}

export const UnsupportedPage: React.FC<UnsupportedPageProps> = ({
  missingApis,
}) => {
  return (
    <main className="min-h-screen flex items-center justify-center px-[var(--space-md)] py-[var(--space-3xl)] bg-[var(--color-background)] text-[var(--color-foreground)]">
      <Card className="max-w-md w-full text-center flex flex-col items-center gap-[var(--space-md)]">
        <div className="w-[var(--touch-target-lg)] h-[var(--touch-target-lg)] rounded-[var(--radius-xl)] bg-[var(--color-muted)] text-[var(--color-warning)] flex items-center justify-center">
          <MonitorX
            className="w-[var(--icon-lg)] h-[var(--icon-lg)]"
            aria-hidden="true"
          />
        </div>
        <h1 className="text-[length:var(--text-2xl)] font-[var(--weight-bold)]">
          {STRINGS.unsupported.title}
        </h1>
        <p className="text-[length:var(--text-sm)] text-[var(--color-muted-foreground)]">
          {STRINGS.unsupported.description}
        </p>
        {missingApis.length > 0 && (
          <p className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] bg-[var(--color-muted)] px-[var(--space-md)] py-[var(--space-xs)] rounded-[var(--radius-full)]">
            {STRINGS.unsupported.missingPrefix} {missingApis.join(', ')}
          </p>
        )}
      </Card>
    </main>
  );
};
