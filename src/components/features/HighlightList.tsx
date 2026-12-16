import React from 'react';
import { Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { STRINGS } from '../../content/strings.en';
import { formatTimecode } from '../../lib/format';
import type { HighlightSuggestion } from '../../types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';
import { Spinner } from '../ui/Spinner';

interface HighlightListProps {
  highlights: HighlightSuggestion[];
  selectedId: string | null;
  loading: boolean;
  error: string | null;
  isOnline: boolean;
  onSelect: (item: HighlightSuggestion) => void;
  onUse: (item: HighlightSuggestion) => void;
  onRetry: () => void;
  onSkipManual: () => void;
}

export const HighlightList: React.FC<HighlightListProps> = ({
  highlights,
  selectedId,
  loading,
  error,
  isOnline,
  onSelect,
  onUse,
  onRetry,
  onSkipManual,
}) => {
  if (loading) {
    return (
      <div className="flex flex-col gap-[var(--space-md)]" aria-live="polite">
        <Card className="p-[var(--space-md)] flex flex-col gap-[var(--space-xs)]">
          <Spinner label={STRINGS.highlights.loadingText} />
          <p className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
            {STRINGS.highlights.loadingSubtext}
          </p>
        </Card>
        {[1, 2, 3].map((i) => (
          <Card key={i} className="flex flex-col gap-[var(--space-sm)]">
            <Skeleton className="h-[var(--space-lg)] w-1/3" />
            <Skeleton className="h-[var(--space-lg)] w-full" />
            <Skeleton className="h-[var(--space-md)] w-2/3" />
          </Card>
        ))}
      </div>
    );
  }

  if (error || (!isOnline && highlights.length === 0)) {
    const isRateLimited = error === STRINGS.highlights.errors.rateLimited;
    const title = isRateLimited
      ? STRINGS.highlights.errors.rateLimited
      : STRINGS.highlights.errorTitle;
    const detail = isRateLimited
      ? STRINGS.highlights.errorFallbackHint
      : error && error !== STRINGS.highlights.errorTitle
        ? error
        : !isOnline
          ? STRINGS.highlights.offlineNotice
          : STRINGS.highlights.errorFallbackHint;

    return (
      <ErrorState
        title={title}
        message={detail}
        onRetry={onRetry}
        secondaryAction={
          <Button variant="secondary" onClick={onSkipManual}>
            {STRINGS.highlights.skipManual}
          </Button>
        }
      />
    );
  }

  if (highlights.length === 0) {
    return (
      <EmptyState
        icon={
          <Sparkles
            className="w-[var(--icon-md)] h-[var(--icon-md)]"
            aria-hidden="true"
          />
        }
        title={STRINGS.highlights.emptyTitle}
        description={STRINGS.highlights.emptyDescription}
        action={
          <div className="flex flex-wrap items-center justify-center gap-[var(--space-sm)]">
            <Button variant="primary" onClick={onRetry}>
              {STRINGS.highlights.analyzeNow}
            </Button>
            <Button variant="secondary" onClick={onSkipManual}>
              {STRINGS.highlights.skipManual}
            </Button>
          </div>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-[var(--space-md)]">
      {highlights.map((item, idx) => {
        const isTop = idx === 0;
        const isSelected = item.id === selectedId || (selectedId === null && isTop);
        const duration = Math.max(1, Math.round(item.end - item.start));

        return (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.22,
              delay: idx * 0.05,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <Card
              selected={isSelected}
              interactive
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  if ((e.target as HTMLElement).closest('button')) return;
                  e.preventDefault();
                  onSelect(item);
                }
              }}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                onSelect(item);
              }}
              className="flex flex-col gap-[var(--space-sm)]"
            >
              <div className="flex items-center justify-between gap-[var(--space-sm)]">
                <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] bg-[var(--color-muted)] px-[var(--space-sm)] py-[var(--space-2xs)] rounded-[var(--radius-full)]">
                  {formatTimecode(item.start)} – {formatTimecode(item.end)}
                </span>
                <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                  {duration}s{isTop ? ` · ${STRINGS.highlights.topPick}` : ''}
                </span>
              </div>
              <h3 className="text-[length:var(--text-base)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
                {item.hook}
              </h3>
              <p className="text-[length:var(--text-sm)] text-[var(--color-muted-foreground)]">
                {item.reason}
              </p>
              <div className="flex justify-end pt-[var(--space-xs)]">
                <Button
                  variant={isTop ? 'primary' : 'secondary'}
                  onClick={() => onUse(item)}
                >
                  {STRINGS.highlights.useThis}
                </Button>
              </div>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );
};
