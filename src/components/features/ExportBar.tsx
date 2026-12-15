import React from 'react';
import { CheckCircle2, Download } from 'lucide-react';
import { STRINGS } from '../../content/strings.en';
import { formatFileSize } from '../../lib/format';
import type { ExportFormat, ExportStatus } from '../../types';
import { Button } from '../ui/Button';

interface ExportBarProps {
  status: ExportStatus;
  detectedFormat: ExportFormat;
  progress: number;
  exportedFileName: string | null;
  exportedSizeBytes: number | null;
  onExport: () => void;
  onCancel: () => void;
  onDownload: () => void;
}

export const ExportBar: React.FC<ExportBarProps> = ({
  status,
  detectedFormat,
  progress,
  exportedFileName,
  exportedSizeBytes,
  onExport,
  onCancel,
  onDownload,
}) => {
  return (
    <footer className="sticky bottom-0 z-[var(--z-sticky)] bg-[var(--color-card)] border-t border-[var(--color-border)]">
      <div className="max-w-[var(--content-max)] mx-auto px-[var(--space-md)] lg:px-[var(--space-lg)] py-[var(--space-md)] flex flex-wrap items-center justify-between gap-[var(--space-md)]">
        {status === 'idle' && (
          <>
            <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] bg-[var(--color-muted)] border border-[var(--color-border)] px-[var(--space-md)] py-[var(--space-xs)] rounded-[var(--radius-full)]">
              {detectedFormat} • {STRINGS.exportBar.formatBadgePrefix}
            </span>

            <Button variant="primary" size="lg" onClick={onExport}>
              {STRINGS.exportBar.exportButton}
            </Button>
          </>
        )}

        {status === 'exporting' && (
          <>
            <div className="flex-1 min-w-[var(--progress-min-width)] flex flex-col gap-[var(--space-xs)]">
              <div className="flex items-center justify-between gap-[var(--space-sm)]">
                <span className="cs-mono text-[length:var(--text-sm)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
                  {STRINGS.exportBar.exportingPrefix} {progress}%
                </span>
                <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                  {detectedFormat} • {STRINGS.exportBar.formatBadgePrefix}
                </span>
              </div>
              <div className="w-full h-[var(--progress-height)] rounded-[var(--radius-full)] bg-[var(--color-muted)] overflow-hidden">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-[var(--color-primary)] rounded-[var(--radius-full)] transition-[width] duration-[var(--duration-fast)] ease-[var(--ease-standard)]"
                />
              </div>
            </div>

            <Button variant="secondary" onClick={onCancel}>
              {STRINGS.exportBar.cancelButton}
            </Button>
          </>
        )}

        {status === 'done' && (
          <>
            <div className="flex items-center gap-[var(--space-sm)] min-w-0 flex-wrap">
              <CheckCircle2
                className="w-[var(--icon-md)] h-[var(--icon-md)] text-[var(--color-success)] shrink-0"
                aria-hidden="true"
              />
              <span className="text-[length:var(--text-sm)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
                {STRINGS.exportBar.readyLabel}
              </span>
              {exportedFileName && exportedSizeBytes !== null && (
                <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-muted-foreground)] truncate">
                  {exportedFileName} ({formatFileSize(exportedSizeBytes)})
                </span>
              )}
              <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] bg-[var(--color-muted)] px-[var(--space-sm)] py-[var(--space-2xs)] rounded-[var(--radius-full)]">
                {detectedFormat}
              </span>
            </div>

            <div className="flex items-center gap-[var(--space-sm)]">
              <Button variant="ghost" onClick={onExport}>
                {STRINGS.exportBar.reexportButton}
              </Button>
              <Button
                variant="primary"
                size="lg"
                onClick={onDownload}
                icon={
                  <Download
                    className="w-[var(--icon-md)] h-[var(--icon-md)]"
                    aria-hidden="true"
                  />
                }
              >
                {STRINGS.exportBar.downloadButton}
              </Button>
            </div>
          </>
        )}
      </div>
    </footer>
  );
};
