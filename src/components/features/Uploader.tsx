import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudOff,
  Download,
  Film,
  FolderOpen,
  Play,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { APP_CONFIG } from '../../config/app.config';
import { BRAND_PRESETS } from '../../config/branding.config';
import { STRINGS } from '../../content/strings.en';
import {
  formatFileSize,
  formatRelativeTime,
  formatTimecode,
} from '../../lib/format';
import { loadVideoAssetFromUrl, validateVideoFile } from '../../lib/video';
import type { SavedProject, SessionExport, VideoAsset } from '../../types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Modal } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import { Spinner } from '../ui/Spinner';

interface UploaderProps {
  asset: VideoAsset | null;
  sampleAvailable: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  sessionExports: SessionExport[];
  savedProjects: SavedProject[];
  projectsLoading: boolean;
  cloudAvailable: boolean;
  onSelectFile: (file: File) => void;
  onUseSample: () => void;
  onClearError: () => void;
  onContinueToHighlights: () => void;
  onContinueToEditor: () => void;
  onDownloadSessionExport: (item: SessionExport) => void;
  onOpenSavedProject: (project: SavedProject, loadedAsset: VideoAsset) => void;
  onDeleteSavedProject: (projectId: string) => Promise<void>;
}

export const Uploader: React.FC<UploaderProps> = ({
  asset,
  sampleAvailable,
  isLoading,
  errorMessage,
  sessionExports,
  savedProjects,
  projectsLoading,
  cloudAvailable,
  onSelectFile,
  onUseSample,
  onClearError,
  onContinueToHighlights,
  onContinueToEditor,
  onDownloadSessionExport,
  onOpenSavedProject,
  onDeleteSavedProject,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const reopenInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewItem, setPreviewItem] = useState<SessionExport | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<SavedProject | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [reopenTarget, setReopenTarget] = useState<SavedProject | null>(null);
  const [reopenInspecting, setReopenInspecting] = useState(false);
  const [reopenError, setReopenError] = useState<string | null>(null);
  const [mismatchAsset, setMismatchAsset] = useState<VideoAsset | null>(null);

  useEffect(() => {
    return () => {
      if (mismatchAsset && !mismatchAsset.isSample) {
        URL.revokeObjectURL(mismatchAsset.objectUrl);
      }
    };
  }, [mismatchAsset]);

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

  const closeReopenModal = (revokePending = true) => {
    if (revokePending && mismatchAsset && !mismatchAsset.isSample) {
      URL.revokeObjectURL(mismatchAsset.objectUrl);
    }
    setMismatchAsset(null);
    setReopenError(null);
    setReopenInspecting(false);
    setReopenTarget(null);
  };

  const handleReopenFileSelected = async (file: File) => {
    if (!reopenTarget) return;
    setReopenError(null);

    const validationErr = validateVideoFile(file);
    if (validationErr) {
      setReopenError(validationErr);
      return;
    }

    setReopenInspecting(true);
    const url = URL.createObjectURL(file);
    try {
      const loaded = await loadVideoAssetFromUrl(url, file.name, false);
      const nameMatches = loaded.fileName === reopenTarget.sourceFileName;
      const durationMatches =
        Math.abs(loaded.durationSec - reopenTarget.sourceDurationSec) <=
        APP_CONFIG.FILE_DURATION_MATCH_TOLERANCE_SEC;

      if (nameMatches && durationMatches) {
        const target = reopenTarget;
        closeReopenModal(false);
        onOpenSavedProject(target, loaded);
      } else {
        if (mismatchAsset && !mismatchAsset.isSample) {
          URL.revokeObjectURL(mismatchAsset.objectUrl);
        }
        setMismatchAsset(loaded);
      }
    } catch (err) {
      URL.revokeObjectURL(url);
      setReopenError(
        err instanceof Error ? err.message : STRINGS.upload.errors.corrupt
      );
    } finally {
      setReopenInspecting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      await onDeleteSavedProject(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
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
              <CloudUploadPlaceholderIcon />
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

      {/* Saved projects from Firestore */}
      <section className="flex flex-col gap-[var(--space-md)]">
        <div className="flex flex-wrap items-center justify-between gap-[var(--space-sm)]">
          <h2 className="text-[length:var(--text-xl)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
            {STRINGS.projects.heading}
          </h2>
          {!cloudAvailable && (
            <span className="inline-flex items-center gap-[var(--space-xs)] text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
              <CloudOff className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              <span>{STRINGS.projects.cloudUnavailableNote}</span>
            </span>
          )}
        </div>

        {projectsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--space-md)]">
            <Skeleton className="h-[calc(var(--touch-target-lg)*3)]" />
            <Skeleton className="h-[calc(var(--touch-target-lg)*3)]" />
          </div>
        ) : savedProjects.length === 0 ? (
          <EmptyState
            icon={
              <Cloud
                className="w-[var(--icon-md)] h-[var(--icon-md)]"
                aria-hidden="true"
              />
            }
            title={STRINGS.projects.emptyTitle}
            description={STRINGS.projects.emptyDescription}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-[var(--space-md)]">
            {savedProjects.map((project, idx) => {
              const brandMeta = BRAND_PRESETS[project.brandId] ?? BRAND_PRESETS.none;
              return (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.18,
                    delay: idx * 0.03,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <Card className="p-[var(--space-md)] flex flex-col gap-[var(--space-sm)]">
                    <div className="flex items-start justify-between gap-[var(--space-sm)]">
                      <div className="min-w-0 flex flex-col gap-[var(--space-2xs)]">
                        <h3 className="text-[length:var(--text-base)] font-[var(--weight-semibold)] text-[var(--color-foreground)] truncate">
                          {project.title}
                        </h3>
                        <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-muted-foreground)] truncate">
                          {project.sourceFileName} • {formatTimecode(project.sourceDurationSec)}
                        </span>
                      </div>
                      <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] bg-[var(--color-muted)] px-[var(--space-sm)] py-[var(--space-2xs)] rounded-[var(--radius-full)] shrink-0">
                        {project.aspect}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-[var(--space-sm)] pt-[var(--space-xs)] border-t border-[var(--color-border)]">
                      <div className="flex items-center gap-[var(--space-xs)] text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                        <span>{brandMeta.name}</span>
                        <span>•</span>
                        <span>
                          {STRINGS.projects.updatedPrefix} {formatRelativeTime(project.updatedAtMs)}
                        </span>
                      </div>

                      <div className="flex items-center gap-[var(--space-xs)]">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`${STRINGS.projects.delete}: ${project.title}`}
                          onClick={() => setDeleteTarget(project)}
                          icon={
                            <Trash2
                              className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                              aria-hidden="true"
                            />
                          }
                        >
                          {STRINGS.projects.delete}
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            setReopenError(null);
                            setMismatchAsset(null);
                            setReopenTarget(project);
                          }}
                          icon={
                            <FolderOpen
                              className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                              aria-hidden="true"
                            />
                          }
                        >
                          {STRINGS.projects.open}
                        </Button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent exports (Firestore history + in-session blobs) */}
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
            {sessionExports.map((item, idx) => {
              const aspectThumb =
                item.aspect === '1:1'
                  ? 'aspect-square'
                  : item.aspect === '4:5'
                    ? 'aspect-[4/5]'
                    : 'aspect-[9/16]';
              const brandLabel =
                item.brandId && item.brandId !== 'none'
                  ? BRAND_PRESETS[item.brandId]?.name
                  : null;

              return (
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
                        className={`w-[var(--thumb-width)] ${aspectThumb} rounded-[var(--radius-sm)] object-cover shrink-0 bg-[var(--color-muted)]`}
                      />
                    ) : (
                      <div
                        className={`w-[var(--thumb-width)] ${aspectThumb} rounded-[var(--radius-sm)] bg-[var(--color-muted)] flex items-center justify-center shrink-0`}
                      >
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
                      <div className="flex flex-wrap items-center gap-[var(--space-xs)] text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                        <span className="cs-mono text-[var(--color-secondary)]">
                          {formatTimecode(item.durationSec)}
                        </span>
                        <span>•</span>
                        <span className="cs-mono">{item.format}</span>
                        {item.aspect && (
                          <>
                            <span>•</span>
                            <span className="cs-mono">{item.aspect}</span>
                          </>
                        )}
                        {item.sizeBytes > 0 && (
                          <>
                            <span>•</span>
                            <span className="cs-mono">{formatFileSize(item.sizeBytes)}</span>
                          </>
                        )}
                      </div>

                      {item.blobUrl ? (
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
                      ) : (
                        <div className="flex items-center gap-[var(--space-xs)] text-[length:var(--text-xs)] text-[var(--color-muted-foreground)] pt-[var(--space-2xs)]">
                          <span>{item.createdAtLabel}</span>
                          {brandLabel && (
                            <>
                              <span>•</span>
                              <span>{brandLabel}</span>
                            </>
                          )}
                          <span>•</span>
                          <span>{STRINGS.sessionExports.cloudOnlyNote}</span>
                        </div>
                      )}
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Export Preview Modal */}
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

      {/* Reopen Saved Project: Select Source Video Modal */}
      <Modal
        open={Boolean(reopenTarget)}
        title={
          mismatchAsset
            ? STRINGS.projects.reopenMismatchTitle
            : STRINGS.projects.reopenModalTitle
        }
        onClose={() => closeReopenModal(true)}
      >
        {reopenTarget && (
          <div className="flex flex-col gap-[var(--space-md)]">
            <input
              ref={reopenInputRef}
              type="file"
              accept={APP_CONFIG.ACCEPTED_VIDEO_EXTENSIONS.join(',')}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleReopenFileSelected(file);
                e.target.value = '';
              }}
            />

            {!mismatchAsset ? (
              <>
                <p className="text-[length:var(--text-sm)] text-[var(--color-muted-foreground)]">
                  {STRINGS.projects.reopenDescription}
                </p>
                <div className="rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-border)] p-[var(--space-md)] flex flex-col gap-[var(--space-xs)]">
                  <span className="text-[length:var(--text-xs)] font-[var(--weight-semibold)] text-[var(--color-muted-foreground)]">
                    {STRINGS.projects.reopenExpectedLabel}
                  </span>
                  <span className="cs-mono text-[length:var(--text-sm)] font-[var(--weight-semibold)] text-[var(--color-foreground)] break-all">
                    {reopenTarget.sourceFileName}
                  </span>
                  <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)]">
                    {formatTimecode(reopenTarget.sourceDurationSec)}
                  </span>
                </div>
                {reopenError && (
                  <p
                    role="alert"
                    className="text-[length:var(--text-xs)] text-[var(--color-destructive)]"
                  >
                    {reopenError}
                  </p>
                )}
                {reopenInspecting ? (
                  <Spinner label={STRINGS.upload.loadingMeta} />
                ) : (
                  <div className="flex justify-end gap-[var(--space-sm)]">
                    <Button variant="ghost" onClick={() => closeReopenModal(true)}>
                      {STRINGS.common.close}
                    </Button>
                    <Button
                      variant="primary"
                      onClick={() => reopenInputRef.current?.click()}
                      icon={
                        <FolderOpen
                          className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                          aria-hidden="true"
                        />
                      }
                    >
                      {STRINGS.projects.reopenChooseVideo}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-warning)] p-[var(--space-md)] flex items-start gap-[var(--space-sm)]">
                  <AlertTriangle
                    className="w-[var(--icon-md)] h-[var(--icon-md)] text-[var(--color-warning)] shrink-0"
                    aria-hidden="true"
                  />
                  <p className="text-[length:var(--text-sm)] text-[var(--color-foreground)]">
                    {STRINGS.projects.reopenMismatchDescription}
                  </p>
                </div>

                <div className="rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-border)] p-[var(--space-md)] flex flex-col gap-[var(--space-sm)]">
                  <div className="flex flex-col gap-[var(--space-2xs)]">
                    <span className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                      {STRINGS.projects.reopenExpectedLabel}
                    </span>
                    <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-foreground)] break-all">
                      {reopenTarget.sourceFileName} ({formatTimecode(reopenTarget.sourceDurationSec)})
                    </span>
                  </div>
                  <div className="flex flex-col gap-[var(--space-2xs)]">
                    <span className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                      {STRINGS.projects.reopenSelectedLabel}
                    </span>
                    <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] break-all">
                      {mismatchAsset.fileName} ({formatTimecode(mismatchAsset.durationSec)})
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-[var(--space-sm)]">
                  <Button
                    variant="secondary"
                    onClick={() => reopenInputRef.current?.click()}
                  >
                    {STRINGS.projects.reopenChooseAnother}
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => {
                      const target = reopenTarget;
                      const loaded = mismatchAsset;
                      closeReopenModal(false);
                      onOpenSavedProject(target, loaded);
                    }}
                  >
                    {STRINGS.projects.reopenContinueAnyway}
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Project Confirm Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        title={STRINGS.projects.deleteModalTitle}
        onClose={() => !deleteBusy && setDeleteTarget(null)}
      >
        {deleteTarget && (
          <div className="flex flex-col gap-[var(--space-md)]">
            <p className="text-[length:var(--text-sm)] text-[var(--color-muted-foreground)]">
              {STRINGS.projects.deleteModalBody}
            </p>
            <div className="rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-border)] p-[var(--space-sm)]">
              <span className="text-[length:var(--text-sm)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
                {deleteTarget.title}
              </span>
            </div>
            <div className="flex justify-end gap-[var(--space-sm)]">
              <Button
                variant="ghost"
                disabled={deleteBusy}
                onClick={() => setDeleteTarget(null)}
              >
                {STRINGS.projects.deleteCancel}
              </Button>
              <Button
                variant="destructive"
                loading={deleteBusy}
                onClick={handleConfirmDelete}
              >
                {STRINGS.projects.deleteConfirm}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

const CloudUploadPlaceholderIcon: React.FC = () => (
  <Cloud className="w-[var(--icon-lg)] h-[var(--icon-lg)]" aria-hidden="true" />
);
