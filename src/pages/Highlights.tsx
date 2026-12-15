import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { HighlightList } from '../components/features/HighlightList';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { TimelineScrubber } from '../components/ui/TimelineScrubber';
import { APP_CONFIG } from '../config/app.config';
import { STRINGS } from '../content/strings.en';
import { formatTimecode } from '../lib/format';
import type { HighlightSuggestion, VideoAsset } from '../types';

interface HighlightsPageProps {
  asset: VideoAsset | null;
  highlights: HighlightSuggestion[];
  selectedHighlightId: string | null;
  isLoading: boolean;
  error: string | null;
  isOnline: boolean;
  onSelectHighlight: (item: HighlightSuggestion) => void;
  onUseHighlight: (item: HighlightSuggestion) => void;
  onAnalyze: () => void;
  onBackToUpload: () => void;
  onSkipToEditor: () => void;
}

export const HighlightsPage: React.FC<HighlightsPageProps> = ({
  asset,
  highlights,
  selectedHighlightId,
  isLoading,
  error,
  isOnline,
  onSelectHighlight,
  onUseHighlight,
  onAnalyze,
  onBackToUpload,
  onSkipToEditor,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const highlightStopSecRef = useRef<number | null>(null);
  const isScrubbingRef = useRef(false);
  const usedNativeFullscreenRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [tapFeedback, setTapFeedback] = useState<{
    kind: 'play' | 'pause';
    seq: number;
  } | null>(null);

  const selectedHighlight =
    highlights.find((h) => h.id === selectedHighlightId) ?? highlights[0] ?? null;

  const seekToTime = useCallback(
    (targetSec: number, clearHighlightStop = true) => {
      if (!asset) return;
      const clamped = Math.max(0, Math.min(asset.durationSec, targetSec));
      if (clearHighlightStop) {
        highlightStopSecRef.current = null;
      }
      setCurrentSec(clamped);
      const video = videoRef.current;
      if (!video) return;
      if (video.readyState >= 1) {
        video.currentTime = clamped;
      } else {
        pendingSeekRef.current = clamped;
      }
    },
    [asset]
  );

  // Sync video to initial selected highlight once highlights load
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !selectedHighlight) return;
    if (
      video.currentTime < selectedHighlight.start ||
      video.currentTime > selectedHighlight.end
    ) {
      highlightStopSecRef.current = selectedHighlight.end;
      seekToTime(selectedHighlight.start, false);
    }
  }, [selectedHighlight, seekToTime]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  const togglePlay = useCallback(
    (showTapOverlay = false) => {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) {
        if (
          highlightStopSecRef.current !== null &&
          selectedHighlight &&
          (video.currentTime < selectedHighlight.start ||
            video.currentTime >= selectedHighlight.end)
        ) {
          video.currentTime = selectedHighlight.start;
        }
        video.play().catch(() => {});
        setIsPlaying(true);
        if (showTapOverlay) {
          setTapFeedback({ kind: 'play', seq: Date.now() });
        }
      } else {
        video.pause();
        setIsPlaying(false);
        if (showTapOverlay) {
          setTapFeedback({ kind: 'pause', seq: Date.now() });
        }
      }
    },
    [selectedHighlight]
  );

  const nudgePlayback = useCallback(
    (deltaSec: number) => {
      seekToTime(currentSec + deltaSec, true);
    },
    [currentSec, seekToTime]
  );

  const exitFullscreen = useCallback(() => {
    usedNativeFullscreenRef.current = false;
    setIsFullscreen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
    } else {
      setIsFullscreen(true);
      const el = stageRef.current;
      if (el?.requestFullscreen) {
        el.requestFullscreen()
          .then(() => {
            usedNativeFullscreenRef.current = true;
          })
          .catch(() => {
            usedNativeFullscreenRef.current = false;
          });
      }
    }
  }, [isFullscreen, exitFullscreen]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && usedNativeFullscreenRef.current) {
        usedNativeFullscreenRef.current = false;
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        exitFullscreen();
      } else if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlay(true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        nudgePlayback(-APP_CONFIG.PLAYER_SEEK_STEP_SEC);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nudgePlayback(APP_CONFIG.PLAYER_SEEK_STEP_SEC);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setIsMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        exitFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, exitFullscreen, togglePlay, nudgePlayback]);

  useEffect(() => {
    if (!tapFeedback) return;
    const timer = window.setTimeout(() => setTapFeedback(null), 550);
    return () => window.clearTimeout(timer);
  }, [tapFeedback]);

  const scrubberSegments = useMemo(
    () =>
      highlights.map((h) => ({
        id: h.id,
        start: h.start,
        end: h.end,
        active: selectedHighlight?.id === h.id,
      })),
    [highlights, selectedHighlight]
  );

  if (!asset) {
    return (
      <main className="flex-1 max-w-[var(--content-narrow)] w-full mx-auto px-[var(--space-md)] py-[var(--space-2xl)]">
        <EmptyState
          icon={
            <ArrowLeft
              className="w-[var(--icon-md)] h-[var(--icon-md)]"
              aria-hidden="true"
            />
          }
          title={STRINGS.editor.noClipTitle}
          description={STRINGS.editor.noClipDescription}
          action={
            <Button variant="primary" onClick={onBackToUpload}>
              {STRINGS.editor.goToUpload}
            </Button>
          }
        />
      </main>
    );
  }

  const handleCardSelect = (item: HighlightSuggestion) => {
    onSelectHighlight(item);
    highlightStopSecRef.current = item.end;
    seekToTime(item.start, false);
    const video = videoRef.current;
    if (video) {
      video.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  return (
    <main className="flex-1 max-w-[var(--content-max)] w-full mx-auto px-[var(--space-md)] lg:px-[var(--space-lg)] py-[var(--space-lg)]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[var(--space-lg)] items-start">
        <section className="lg:col-span-7 flex flex-col gap-[var(--space-md)]">
          <div className="flex items-center justify-between gap-[var(--space-sm)]">
            <div className="flex items-center gap-[var(--space-sm)] min-w-0">
              <Button
                variant="secondary"
                size="sm"
                onClick={onBackToUpload}
                aria-label={STRINGS.highlights.backToUpload}
                icon={
                  <ArrowLeft
                    className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                    aria-hidden="true"
                  />
                }
              />
              <div className="min-w-0">
                <h1 className="text-[length:var(--text-xl)] font-[var(--weight-semibold)] truncate">
                  {asset.fileName}
                </h1>
                <p className="cs-mono text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                  {formatTimecode(asset.durationSec)} · {asset.width}×{asset.height}
                </p>
              </div>
            </div>

            {selectedHighlight && (
              <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] bg-[var(--color-muted)] border border-[var(--color-border)] px-[var(--space-sm)] py-[var(--space-xs)] rounded-[var(--radius-full)] shrink-0">
                {STRINGS.highlights.previewBadgePrefix}{' '}
                {formatTimecode(selectedHighlight.start)} –{' '}
                {formatTimecode(selectedHighlight.end)}
              </span>
            )}
          </div>

          <div
            ref={stageRef}
            role={isFullscreen ? 'dialog' : undefined}
            aria-modal={isFullscreen || undefined}
            aria-label={isFullscreen ? STRINGS.editor.fullscreenTitle : undefined}
            className={
              isFullscreen
                ? 'fixed inset-0 z-[var(--z-modal)] bg-[var(--color-canvas-bg)] p-[var(--space-md)] sm:p-[var(--space-lg)] flex flex-col items-center justify-between gap-[var(--space-md)]'
                : ''
            }
          >
            {isFullscreen && (
              <div className="w-full max-w-[var(--fullscreen-stage-max-w)] flex items-center justify-between gap-[var(--space-md)] shrink-0">
                <div className="min-w-0 flex flex-col">
                  <span className="text-[length:var(--text-sm)] font-[var(--weight-semibold)] text-[var(--color-foreground)] truncate">
                    {asset.fileName}
                  </span>
                  <span className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)] hidden sm:inline">
                    {STRINGS.editor.fullscreenShortcutsHint}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={exitFullscreen}
                  aria-label={STRINGS.editor.exitFullscreen}
                  className="inline-flex items-center gap-[var(--space-xs)] px-[var(--space-md)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-card)] border border-[var(--color-border-strong)] text-[length:var(--text-sm)] font-[var(--weight-medium)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] cursor-pointer cs-focus-ring shrink-0"
                >
                  <Minimize2
                    className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                    aria-hidden="true"
                  />
                  <span>{STRINGS.editor.exitFullscreen}</span>
                </button>
              </div>
            )}

            <Card
              className={
                isFullscreen
                  ? 'w-full max-w-[var(--fullscreen-stage-max-w)] flex-1 min-h-0 p-0 overflow-hidden flex flex-col'
                  : 'p-0 overflow-hidden flex flex-col'
              }
            >
              <div
                onClick={() => togglePlay(true)}
                className={
                  isFullscreen
                    ? 'relative flex-1 min-h-0 max-h-[var(--fullscreen-landscape-max-h)] bg-[var(--color-canvas-bg)] cursor-pointer'
                    : 'relative aspect-video bg-[var(--color-canvas-bg)] cursor-pointer'
                }
              >
                <video
                  ref={videoRef}
                  src={asset.objectUrl}
                  playsInline
                  onLoadedMetadata={(e) => {
                    if (pendingSeekRef.current !== null) {
                      e.currentTarget.currentTime = pendingSeekRef.current;
                      pendingSeekRef.current = null;
                    }
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={(e) => {
                    const t = e.currentTarget.currentTime;
                    if (!isScrubbingRef.current) {
                      setCurrentSec(t);
                    }
                    if (
                      highlightStopSecRef.current !== null &&
                      t >= highlightStopSecRef.current
                    ) {
                      highlightStopSecRef.current = null;
                      e.currentTarget.pause();
                      setIsPlaying(false);
                    }
                  }}
                  className="w-full h-full object-contain"
                />

                <AnimatePresence>
                  {tapFeedback && (
                    <motion.div
                      key={tapFeedback.seq}
                      initial={{ opacity: 0.9, scale: 0.75 }}
                      animate={{ opacity: 0, scale: 1.25 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center"
                    >
                      <span className="w-[var(--touch-target-lg)] h-[var(--touch-target-lg)] rounded-[var(--radius-full)] bg-[var(--color-overlay)] border border-[var(--color-border-strong)] text-[var(--color-on-primary)] flex items-center justify-center shadow-[var(--shadow-lg)]">
                        {tapFeedback.kind === 'play' ? (
                          <Play className="w-[var(--icon-md)] h-[var(--icon-md)]" />
                        ) : (
                          <Pause className="w-[var(--icon-md)] h-[var(--icon-md)]" />
                        )}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="p-[var(--space-md)] border-t border-[var(--color-border)] flex flex-col gap-[var(--space-xs)] shrink-0">
                <TimelineScrubber
                  currentSec={currentSec}
                  durationSec={asset.durationSec}
                  ariaLabel={STRINGS.editor.seekScrubberAria}
                  segments={scrubberSegments}
                  onScrubStart={() => {
                    isScrubbingRef.current = true;
                  }}
                  onSeek={(sec) => seekToTime(sec, true)}
                  onScrubEnd={() => {
                    isScrubbingRef.current = false;
                  }}
                />

                <div className="flex flex-wrap items-center justify-between gap-[var(--space-sm)]">
                  <div className="flex items-center gap-[var(--space-xs)]">
                    <button
                      type="button"
                      onClick={() => nudgePlayback(-APP_CONFIG.PLAYER_SEEK_STEP_SEC)}
                      title={STRINGS.editor.rewindPreview}
                      aria-label={STRINGS.editor.rewindPreview}
                      className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-border-strong)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] active:scale-[0.96] cursor-pointer cs-focus-ring transition-[border-color,transform] duration-[var(--duration-fast)]"
                    >
                      <RotateCcw
                        className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePlay(false)}
                      aria-label={
                        isPlaying
                          ? STRINGS.editor.pausePreview
                          : STRINGS.editor.playPreview
                      }
                      className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-primary)] text-[var(--color-on-primary)] hover:opacity-90 active:scale-[0.96] cursor-pointer cs-focus-ring transition-[opacity,transform] duration-[var(--duration-fast)]"
                    >
                      {isPlaying ? (
                        <Pause
                          className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Play
                          className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => nudgePlayback(APP_CONFIG.PLAYER_SEEK_STEP_SEC)}
                      title={STRINGS.editor.forwardPreview}
                      aria-label={STRINGS.editor.forwardPreview}
                      className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-border-strong)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] active:scale-[0.96] cursor-pointer cs-focus-ring transition-[border-color,transform] duration-[var(--duration-fast)]"
                    >
                      <RotateCw
                        className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                        aria-hidden="true"
                      />
                    </button>

                    <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-muted-foreground)] pl-[var(--space-xs)]">
                      {formatTimecode(Math.floor(currentSec))} /{' '}
                      {formatTimecode(asset.durationSec)}
                    </span>
                  </div>

                  <div className="flex items-center gap-[var(--space-xs)]">
                    <button
                      type="button"
                      onClick={() => setIsMuted((m) => !m)}
                      aria-label={
                        isMuted
                          ? STRINGS.editor.unmutePreview
                          : STRINGS.editor.mutePreview
                      }
                      className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-border-strong)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] active:scale-[0.96] cursor-pointer cs-focus-ring transition-[border-color,transform] duration-[var(--duration-fast)]"
                    >
                      {isMuted ? (
                        <VolumeX
                          className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Volume2
                          className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      title={
                        isFullscreen
                          ? STRINGS.editor.exitFullscreen
                          : STRINGS.editor.enterFullscreen
                      }
                      aria-label={
                        isFullscreen
                          ? STRINGS.editor.exitFullscreen
                          : STRINGS.editor.enterFullscreen
                      }
                      className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-border-strong)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] active:scale-[0.96] cursor-pointer cs-focus-ring transition-[border-color,transform] duration-[var(--duration-fast)]"
                    >
                      {isFullscreen ? (
                        <Minimize2
                          className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Maximize2
                          className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    {!isFullscreen && (
                      <Button variant="ghost" size="sm" onClick={onSkipToEditor}>
                        {STRINGS.highlights.skipManual}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </section>

        <section className="lg:col-span-5 flex flex-col gap-[var(--space-md)]">
          <div className="flex items-center justify-between gap-[var(--space-sm)]">
            <div className="min-w-0">
              <h2 className="text-[length:var(--text-xl)] font-[var(--weight-semibold)]">
                {STRINGS.highlights.heading}
              </h2>
              <p className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                {highlights.length > 0
                  ? `${highlights.length} · ${STRINGS.highlights.subheadingPrefix}`
                  : STRINGS.highlights.subheadingPrefix}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              loading={isLoading}
              disabled={!isOnline || isLoading}
              title={
                !isOnline
                  ? STRINGS.highlights.offlineTooltip
                  : STRINGS.highlights.reanalyzeTooltip
              }
              onClick={onAnalyze}
              icon={
                <RefreshCw
                  className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                  aria-hidden="true"
                />
              }
            >
              {STRINGS.highlights.reanalyze}
            </Button>
          </div>

          <HighlightList
            highlights={highlights}
            selectedId={selectedHighlight?.id ?? null}
            loading={isLoading}
            error={error}
            isOnline={isOnline}
            onSelect={handleCardSelect}
            onUse={onUseHighlight}
            onRetry={onAnalyze}
            onSkipManual={onSkipToEditor}
          />
        </section>
      </div>
    </main>
  );
};
