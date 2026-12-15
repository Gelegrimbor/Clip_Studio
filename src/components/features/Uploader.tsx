import React, { useRef, useState } from 'react';
import {
  CloudUpload,
  Download,
  Film,
  FolderOpen,
  Play,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { APP_CONFIG } from '../../config/app.config';
import { STRINGS } from '../../content/strings.en';
import { formatFileSize, formatTimecode } from '../../lib/format';
import type { SessionExport, VideoAsset } from '../../types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Modal } from '../ui/Modal';
import { Spinner } from '../ui/Spinner';

interface UploaderProps {
  asset: VideoAsset | null;
  sampleAvailable: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  sessionExports: SessionExport[];
  onSelectFile: (file: File) => void;
  onUseSample: () => void;
  onClearError: () => void;
  onContinueToHighlights: () => void;
  onContinueToEditor: () => void;
  onDownloadSessionExport: (item: SessionExport) => void;
}

export const Uploader: React.FC<UploaderProps> = ({
  asset,
  sampleAvailable,
  isLoading,
  errorMessage,
  sessionExports,
  onSelectFile,
  onUseSample,
  onClearError,
  onContinueToHighlights,
  onContinueToEditor,
  onDownloadSessionExport,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewItem, setPreviewItem] = useState<SessionExport | null>(null);

  const openPicker = () => {
    fileInputRef.current?.click();
  };

  const handleDropZoneClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a, video')) return;
    openPicker();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) onSelectFile(file);
  };

  return (
    <div className="max-w-[var(--content-narrow)] w-full mx-auto flex flex-col gap-[var(--space-2xl)]">
      <section className="flex flex-col gap-[var(--space-lg)]">
        <div className="text-center flex flex-col gap-[var(--space-xs)]">
          <h1 className="text-[length:var(--text-2xl)] md:text-[length:var(--text-3xl)] font-[var(--weight-bold)] text-[var(--color-foreground)]">
            {STRINGS.upload.title}
          </h1>
          <p className="text-[length:var(--text-base)] text-[var(--color-muted-foreground)] max-w-2xl mx-auto">
            {STRINGS.upload.description}
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={APP_CONFIG.ACCEPTED_VIDEO_EXTENSIONS.join(',')}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onSelectFile(file);
            e.target.value = '';
          }}
        />

        {errorMessage && (
          <ErrorState
            title={STRINGS.upload.dropZoneTitle}
            message={errorMessage}
            onRetry={() => {
              onClearError();
              openPicker();
            }}
            retryLabel={STRINGS.upload.chooseFile}
          />
        )}

        {!asset ? (
          <motion.div
            role="region"
            aria-label={STRINGS.upload.dropZoneAria}
            onClick={handleDropZoneClick}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            animate={{ scale: isDragging ? 1.01 : 1 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={`rounded-[var(--radius-xl)] border-[length:var(--border-thick)] border-dashed p-[var(--space-2xl)] flex flex-col items-center justify-center text-center gap-[var(--space-md)] transition-colors duration-[var(--duration-fast)] cursor-pointer ${
              isDragging
                ? 'border-[var(--color-ring)] bg-[var(--color-muted)]'
                : 'border-[var(--color-border-strong)] bg-[var(--color-card)] hover:border-[var(--color-ring)]'
            }`}
          >
            <motion.div
              animate={{ y: isDragging ? -4 : 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="w-[var(--touch-target-lg)] h-[var(--touch-target-lg)] rounded-[var(--radius-lg)] bg-[var(--color-muted)] border border-[var(--color-border)] text-[var(--color-secondary)] flex items-center justify-center"
            >
              <CloudUpload
                className="w-[var(--icon-lg)] h-[var(--icon-lg)]"
                aria-hidden="true"
              />
            </motion.div>

            <div className="flex flex-col gap-[var(--space-xs)]">
              <h2 className="text-[length:var(--text-xl)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
                {STRINGS.upload.dropZoneTitle}
              </h2>
              <p className="text-[length:var(--text-sm)] text-[var(--color-muted-foreground)]">
                {STRINGS.upload.dropZoneHint}
              </p>
            </div>

            {isLoading ? (
              <Spinner label={STRINGS.upload.loadingMeta} />
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-[var(--space-md)] pt-[var(--space-xs)]">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={openPicker}
                  icon={
                    <FolderOpen
                      className="w-[var(--icon-md)] h-[var(--icon-md)]"
                      aria-hidden="true"
                    />
                  }
                >
                  {STRINGS.upload.chooseFile}
                </Button>

                {sampleAvailable && (
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={onUseSample}
                    icon={
                      <Sparkles
                        className="w-[var(--icon-md)] h-[var(--icon-md)] text-[var(--color-secondary)]"
                        aria-hidden="true"
                      />
                    }
                  >
                    {STRINGS.upload.useSample}
                  </Button>
                )}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <Card className="flex flex-col gap-[var(--space-md)]">
              <div className="flex flex-wrap items-center justify-between gap-[var(--space-sm)]">
                <div className="flex flex-col gap-[var(--space-2xs)] min-w-0">
                  <h2 className="text-[length:var(--text-lg)] font-[var(--weight-semibold)] text-[var(--color-foreground)] truncate">
                    {asset.fileName}
                  </h2>
                  <div className="flex items-center gap-[var(--space-sm)] text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                    <span className="cs-mono text-[var(--color-secondary)] bg-[var(--color-muted)] px-[var(--space-sm)] py-[var(--space-2xs)] rounded-[var(--radius-full)]">
                      {formatTimecode(asset.durationSec)}
                    </span>
                    <span className="cs-mono">
                      {asset.width}×{asset.height}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-[var(--space-sm)]">
                  <Button variant="ghost" onClick={openPicker}>
                    {STRINGS.upload.replaceClip}
                  </Button>
                  <Button variant="secondary" onClick={onContinueToEditor}>
                    {STRINGS.upload.skipToEditor}
                  </Button>
                  <Button
                    variant="primary"
                    onClick={onContinueToHighlights}
                    icon={
                      <Sparkles
                        className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                        aria-hidden="true"
                      />
                    }
                  >
                    {STRINGS.upload.continueToHighlights}
                  </Button>
                </div>
              </div>

              <div className="rounded-[var(--radius-md)] overflow-hidden bg-[var(--color-canvas-bg)] border border-[var(--color-border)] aspect-video">
                <video
                  src={asset.objectUrl}
                  controls
                  playsInline
                  aria-label={STRINGS.upload.previewHeading}
                  className="w-full h-full object-contain"
                />
              </div>
            </Card>
          </motion.div>
        )}
      </section>

      <section className="flex flex-col gap-[var(--space-md)]">
        <div className="flex items-center justify-between gap-[var(--space-md)]">
          <h2 className="text-[length:var(--text-xl)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
            {STRINGS.sessionExports.heading}
          </h2>
          {sessionExports.length > 0 && (
            <span className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)] cs-mono">
              {sessionExports.length} {STRINGS.sessionExports.readyCountSuffix}
            </span>
          )}
        </div>

        {sessionExports.length === 0 ? (
          <EmptyState
            icon={
              <Film
                className="w-[var(--icon-md)] h-[var(--icon-md)]"
                aria-hidden="true"
              />
            }
            title={STRINGS.sessionExports.emptyTitle}
            description={STRINGS.sessionExports.emptyDescription}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[var(--space-md)]">
            {sessionExports.map((item, idx) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: idx * 0.04,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <Card className="p-[var(--space-sm)] flex items-center gap-[var(--space-md)]">
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      className="w-[var(--thumb-width)] aspect-[9/16] rounded-[var(--radius-sm)] object-cover shrink-0 bg-[var(--color-muted)]"
                    />
                  ) : (
                    <div className="w-[var(--thumb-width)] aspect-[9/16] rounded-[var(--radius-sm)] bg-[var(--color-muted)] flex items-center justify-center shrink-0">
                      <Film
                        className="w-[var(--icon-md)] h-[var(--icon-md)] text-[var(--color-muted-foreground)]"
                        aria-hidden="true"
                      />
                    </div>
                  )}

                  <div className="flex flex-col gap-[var(--space-xs)] min-w-0 flex-1">
                    <h3 className="text-[length:var(--text-sm)] font-[var(--weight-semibold)] text-[var(--color-foreground)] truncate">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-[var(--space-xs)] text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                      <span className="cs-mono text-[var(--color-secondary)]">
                        {formatTimecode(item.durationSec)}
                      </span>
                      <span>•</span>
                      <span className="cs-mono">{item.format}</span>
                      <span>•</span>
                      <span className="cs-mono">{formatFileSize(item.sizeBytes)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-[var(--space-xs)] pt-[var(--space-xs)]">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setPreviewItem(item)}
                        icon={
                          <Play
                            className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                            aria-hidden="true"
                          />
                        }
                      >
                        {STRINGS.sessionExports.previewShort}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onDownloadSessionExport(item)}
                        icon={
                          <Download
                            className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                            aria-hidden="true"
                          />
                        }
                      >
                        {STRINGS.sessionExports.downloadAgain}
                      </Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={Boolean(previewItem)}
        title={previewItem?.title ?? STRINGS.sessionExports.previewShort}
        onClose={() => setPreviewItem(null)}
        maxWidthClass="max-w-[var(--video-modal-max-width)]"
      >
        {previewItem && (
          <div className="flex flex-col gap-[var(--space-md)]">
            <div className="rounded-[var(--radius-lg)] overflow-hidden bg-[var(--color-canvas-bg)] border border-[var(--color-border)] max-h-[var(--fullscreen-landscape-max-h)] mx-auto w-full flex items-center justify-center">
              <video
                src={previewItem.blobUrl}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[var(--fullscreen-landscape-max-h)] object-contain"
              />
            </div>
            <div className="flex items-center justify-between gap-[var(--space-sm)]">
              <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-muted-foreground)] truncate">
                {previewItem.fileName} ({formatFileSize(previewItem.sizeBytes)})
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onDownloadSessionExport(previewItem)}
                icon={
                  <Download
                    className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                    aria-hidden="true"
                  />
                }
              >
                {STRINGS.sessionExports.downloadAgain}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
