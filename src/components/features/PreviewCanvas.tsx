import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { APP_CONFIG, ASPECT_PRESETS } from '../../config/app.config';
import { STRINGS } from '../../content/strings.en';
import { createAudioProcessingChain, dbToLinearGain } from '../../lib/audio';
import { formatTimecode } from '../../lib/format';
import { drawBrandEndCard, drawVerticalFrame } from '../../lib/video';
import type {
  AspectRatioId,
  BrandId,
  CaptionLine,
  CaptionStyleId,
  FramingSettings,
  HookAnimationId,
  VideoAsset,
} from '../../types';
import { TimelineScrubber } from '../ui/TimelineScrubber';

export interface PreviewSeekRequest {
  sec: number;
  seq: number;
}

interface PreviewCanvasProps {
  asset: VideoAsset;
  framing: FramingSettings;
  hookText: string;
  hookAnimation: HookAnimationId;
  captions: CaptionLine[];
  captionStyle: CaptionStyleId;
  showProgressBar: boolean;
  aspectRatio: AspectRatioId;
  brand: BrandId;
  watermarkImg: HTMLImageElement | null;
  previewEndCard?: boolean;
  locked?: boolean;
  seekRequest?: PreviewSeekRequest | null;
  onRelativeTimeChange?: (relativeSec: number) => void;
}

const ASPECT_CONTAINER_CLASS: Record<AspectRatioId, string> = {
  '9:16': 'aspect-[9/16]',
  '1:1': 'aspect-square',
  '4:5': 'aspect-[4/5]',
};

export const PreviewCanvas: React.FC<PreviewCanvasProps> = ({
  asset,
  framing,
  hookText,
  hookAnimation,
  captions,
  captionStyle,
  showProgressBar,
  aspectRatio,
  brand,
  watermarkImg,
  previewEndCard = false,
  locked = false,
  seekRequest = null,
  onRelativeTimeChange,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const pendingSeekAbsRef = useRef<number | null>(null);
  const isScrubbingRef = useRef(false);
  const usedNativeFullscreenRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentRelSec, setCurrentRelSec] = useState(0);
  const [tapFeedback, setTapFeedback] = useState<{
    kind: 'play' | 'pause';
    seq: number;
  } | null>(null);

  const framingRef = useRef(framing);
  const hookRef = useRef(hookText);
  const hookAnimRef = useRef(hookAnimation);
  const captionsRef = useRef(captions);
  const captionStyleRef = useRef(captionStyle);
  const showProgressBarRef = useRef(showProgressBar);
  const brandRef = useRef(brand);
  const watermarkRef = useRef(watermarkImg);
  const previewEndCardRef = useRef(previewEndCard);
  const timeCbRef = useRef(onRelativeTimeChange);

  framingRef.current = framing;
  hookRef.current = hookText;
  hookAnimRef.current = hookAnimation;
  captionsRef.current = captions;
  captionStyleRef.current = captionStyle;
  showProgressBarRef.current = showProgressBar;
  brandRef.current = brand;
  watermarkRef.current = watermarkImg;
  previewEndCardRef.current = previewEndCard;
  timeCbRef.current = onRelativeTimeChange;

  const aspectSpec = ASPECT_PRESETS[aspectRatio] ?? ASPECT_PRESETS['9:16'];
  const aspectClass = ASPECT_CONTAINER_CLASS[aspectRatio] ?? ASPECT_CONTAINER_CLASS['9:16'];

  const clipDuration = Math.max(
    APP_CONFIG.MIN_TRIM_DURATION_SEC,
    framing.trimEndSec - framing.trimStartSec
  );

  const drawCurrentFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (previewEndCardRef.current && brandRef.current !== 'none') {
      drawBrandEndCard(ctx, brandRef.current, watermarkRef.current);
      return;
    }

    const relSec = Math.max(0, video.currentTime - framingRef.current.trimStartSec);
    drawVerticalFrame(ctx, {
      video,
      framing: framingRef.current,
      hookText: hookRef.current,
      hookAnimation: hookAnimRef.current,
      captions: captionsRef.current,
      captionStyle: captionStyleRef.current,
      showProgressBar: showProgressBarRef.current,
      relativeSec: relSec,
      brand: brandRef.current,
      watermarkImg: watermarkRef.current,
      isExport: false,
    });
  }, []);

  const seekToRelative = useCallback(
    (targetRelSec: number) => {
      const video = videoRef.current;
      const start = framingRef.current.trimStartSec;
      const end = framingRef.current.trimEndSec;
      const maxRel = Math.max(0.1, end - start);
      const clampedRel = Math.max(0, Math.min(maxRel, targetRelSec));
      const targetAbs = start + clampedRel;

      setCurrentRelSec(clampedRel);
      timeCbRef.current?.(clampedRel);

      if (!video) return;
      if (video.readyState >= 1) {
        video.currentTime = targetAbs;
      } else {
        pendingSeekAbsRef.current = targetAbs;
      }
      drawCurrentFrame();
    },
    [drawCurrentFrame]
  );

  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = dbToLinearGain(framing.audioBoostDb);
    }
  }, [framing.audioBoostDb]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || isPlaying) return;
    if (
      video.currentTime < framing.trimStartSec ||
      video.currentTime > framing.trimEndSec
    ) {
      seekToRelative(0);
    }
  }, [framing.trimStartSec, framing.trimEndSec, isPlaying, seekToRelative]);

  useEffect(() => {
    if (previewEndCard && videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  }, [previewEndCard]);

  // Redraw whenever overlay/framing/brand props change while paused
  useEffect(() => {
    drawCurrentFrame();
  }, [
    framing,
    hookText,
    hookAnimation,
    captions,
    captionStyle,
    showProgressBar,
    aspectRatio,
    brand,
    watermarkImg,
    previewEndCard,
    drawCurrentFrame,
  ]);

  // Ensure web fonts (Inter) trigger a canvas redraw once loaded
  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let active = true;
    document.fonts.ready.then(() => {
      if (active) drawCurrentFrame();
    });
    return () => {
      active = false;
    };
  }, [drawCurrentFrame]);

  // Handle external seek requests (e.g., clicking a caption timestamp)
  useEffect(() => {
    if (!seekRequest || previewEndCardRef.current) return;
    seekToRelative(seekRequest.sec);
  }, [seekRequest, seekToRelative]);

  // Sync video decode events for paused scrubbing & initial load
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      const target =
        pendingSeekAbsRef.current !== null
          ? pendingSeekAbsRef.current
          : framingRef.current.trimStartSec;
      pendingSeekAbsRef.current = null;
      video.currentTime = target;
    };

    const handleLoadedData = () => {
      drawCurrentFrame();
    };

    const handleSeeked = () => {
      drawCurrentFrame();
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);
    video.addEventListener('loadeddata', handleLoadedData);
    video.addEventListener('seeked', handleSeeked);

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('loadeddata', handleLoadedData);
      video.removeEventListener('seeked', handleSeeked);
    };
  }, [asset.objectUrl, drawCurrentFrame]);

  // Run rAF render loop ONLY while actively playing
  useEffect(() => {
    if (!isPlaying) return;
    const video = videoRef.current;
    if (!video) return;

    let rafId = 0;
    let lastParentEmit = -1;

    const tick = () => {
      drawCurrentFrame();

      if (!video.paused && video.currentTime >= framingRef.current.trimEndSec) {
        video.currentTime = framingRef.current.trimStartSec;
      }

      const relSec = Math.max(0, video.currentTime - framingRef.current.trimStartSec);
      if (!isScrubbingRef.current) {
        setCurrentRelSec(relSec);
      }

      const flooredTenth = Math.floor(relSec * 4);
      if (flooredTenth !== lastParentEmit) {
        lastParentEmit = flooredTenth;
        timeCbRef.current?.(relSec);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, drawCurrentFrame]);

  useEffect(() => {
    return () => {
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  // Sync native fullscreen exit (if native fullscreen was granted)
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

  const ensureAudioChain = () => {
    const video = videoRef.current;
    if (!video || audioCtxRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(video);
      const chain = createAudioProcessingChain(
        ctx,
        source,
        ctx.destination,
        framingRef.current.audioBoostDb
      );
      audioCtxRef.current = ctx;
      gainNodeRef.current = chain.gainNode;
    } catch {
      // Fallback to native audio element output
    }
  };

  const togglePlay = useCallback(
    (showTapOverlay = false) => {
      const video = videoRef.current;
      if (!video || locked || previewEndCard) return;

      ensureAudioChain();
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }

      if (video.paused) {
        if (
          video.currentTime < framingRef.current.trimStartSec ||
          video.currentTime >= framingRef.current.trimEndSec
        ) {
          video.currentTime = framingRef.current.trimStartSec;
          setCurrentRelSec(0);
        }
        video.play().catch(() => {});
        setIsPlaying(true);
        if (showTapOverlay) {
          setTapFeedback({ kind: 'play', seq: Date.now() });
        }
      } else {
        video.pause();
        setIsPlaying(false);
        drawCurrentFrame();
        if (showTapOverlay) {
          setTapFeedback({ kind: 'pause', seq: Date.now() });
        }
      }
    },
    [locked, previewEndCard, drawCurrentFrame]
  );

  const nudgePlayback = useCallback(
    (deltaSec: number) => {
      if (locked || previewEndCard) return;
      seekToRelative(currentRelSec + deltaSec);
    },
    [locked, previewEndCard, currentRelSec, seekToRelative]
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

  // Keyboard shortcuts when Theater Fullscreen is active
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

  const handleInlineKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isFullscreen) return;
    if (e.target !== e.currentTarget) return;
    if (e.key === ' ' || e.key.toLowerCase() === 'k') {
      e.preventDefault();
      togglePlay(true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      nudgePlayback(-APP_CONFIG.PLAYER_SEEK_STEP_SEC);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      nudgePlayback(APP_CONFIG.PLAYER_SEEK_STEP_SEC);
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key.toLowerCase() === 'm') {
      e.preventDefault();
      setIsMuted((m) => !m);
    }
  };

  return (
    <div
      ref={stageRef}
      role={isFullscreen ? 'dialog' : undefined}
      aria-modal={isFullscreen || undefined}
      aria-label={isFullscreen ? STRINGS.editor.fullscreenTitle : undefined}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[var(--z-modal)] bg-[var(--color-canvas-bg)] p-[var(--space-md)] sm:p-[var(--space-lg)] flex flex-col items-center justify-between gap-[var(--space-md)]'
          : 'flex flex-col items-center gap-[var(--space-sm)] w-full'
      }
    >
      {isFullscreen && (
        <div className="w-full max-w-[var(--fullscreen-stage-max-w)] flex items-center justify-between gap-[var(--space-md)] shrink-0">
          <div className="min-w-0 flex flex-col">
            <span className="text-[length:var(--text-sm)] font-[var(--weight-semibold)] text-[var(--color-canvas-text)] truncate">
              {asset.fileName}
            </span>
            <span className="text-[length:var(--text-xs)] text-[var(--color-canvas-text)] opacity-75 hidden sm:inline">
              {STRINGS.editor.fullscreenShortcutsHint}
            </span>
          </div>
          <button
            type="button"
            onClick={exitFullscreen}
            aria-label={STRINGS.editor.exitFullscreen}
            className="inline-flex items-center gap-[var(--space-xs)] px-[var(--space-md)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-card)] border border-[var(--color-border-strong)] text-[length:var(--text-sm)] font-[var(--weight-medium)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] cursor-pointer cs-focus-ring shrink-0"
          >
            <Minimize2 className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
            <span>{STRINGS.editor.exitFullscreen}</span>
          </button>
        </div>
      )}

      <div
        tabIndex={0}
        onKeyDown={handleInlineKeyDown}
        onClick={() => togglePlay(true)}
        aria-label={STRINGS.editor.previewAria}
        className={
          isFullscreen
            ? `relative flex-1 min-h-0 h-full max-h-[var(--fullscreen-portrait-max-h)] ${aspectClass} rounded-[var(--radius-xl)] bg-[var(--color-canvas-bg)] border-[length:var(--border-thick)] border-[var(--color-border-strong)] shadow-[var(--shadow-xl)] overflow-hidden cursor-pointer cs-focus-ring`
            : `relative w-full max-w-[var(--preview-frame-width-mobile)] lg:max-w-[var(--preview-frame-width)] ${aspectClass} rounded-[var(--radius-xl)] bg-[var(--color-canvas-bg)] border-[length:var(--border-thick)] border-[var(--color-border-strong)] shadow-[var(--shadow-xl)] overflow-hidden cursor-pointer cs-focus-ring`
        }
      >
        <video
          ref={videoRef}
          src={asset.objectUrl}
          playsInline
          crossOrigin="anonymous"
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
        <canvas
          ref={canvasRef}
          width={aspectSpec.width}
          height={aspectSpec.height}
          className="w-full h-full block"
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

      <div
        className={
          isFullscreen
            ? 'w-full max-w-[var(--modal-max-width)] flex flex-col gap-[var(--space-sm)] shrink-0'
            : 'w-full max-w-[var(--preview-frame-width-mobile)] lg:max-w-[var(--preview-frame-width)] flex flex-col gap-[var(--space-xs)]'
        }
      >
        <TimelineScrubber
          currentSec={currentRelSec}
          durationSec={clipDuration}
          disabled={locked || previewEndCard}
          ariaLabel={STRINGS.editor.seekScrubberAria}
          onScrubStart={() => {
            isScrubbingRef.current = true;
          }}
          onSeek={(sec) => seekToRelative(sec)}
          onScrubEnd={() => {
            isScrubbingRef.current = false;
          }}
        />

        <div className="flex items-center justify-between gap-[var(--space-xs)]">
          <div className="flex items-center gap-[var(--space-xs)]">
            <button
              type="button"
              onClick={() => nudgePlayback(-APP_CONFIG.PLAYER_SEEK_STEP_SEC)}
              disabled={locked || previewEndCard}
              title={STRINGS.editor.rewindPreview}
              aria-label={STRINGS.editor.rewindPreview}
              className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-card)] border border-[var(--color-border)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer cs-focus-ring transition-[border-color,transform] duration-[var(--duration-fast)]"
            >
              <RotateCcw className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => togglePlay(false)}
              disabled={locked || previewEndCard}
              aria-label={
                isPlaying ? STRINGS.editor.pausePreview : STRINGS.editor.playPreview
              }
              className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-primary)] text-[var(--color-on-primary)] hover:opacity-90 active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer cs-focus-ring transition-[opacity,transform] duration-[var(--duration-fast)]"
            >
              {isPlaying ? (
                <Pause className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              ) : (
                <Play className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => nudgePlayback(APP_CONFIG.PLAYER_SEEK_STEP_SEC)}
              disabled={locked || previewEndCard}
              title={STRINGS.editor.forwardPreview}
              aria-label={STRINGS.editor.forwardPreview}
              className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-card)] border border-[var(--color-border)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer cs-focus-ring transition-[border-color,transform] duration-[var(--duration-fast)]"
            >
              <RotateCw className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
            </button>
          </div>

          <span
            className={`cs-mono text-[length:var(--text-xs)] whitespace-nowrap ${
              isFullscreen
                ? 'text-[var(--color-canvas-accent)]'
                : 'text-[var(--color-secondary)]'
            }`}
          >
            {formatTimecode(Math.floor(currentRelSec))} / {formatTimecode(clipDuration)}
          </span>

          <div className="flex items-center gap-[var(--space-xs)]">
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              disabled={locked}
              aria-label={
                isMuted ? STRINGS.editor.unmutePreview : STRINGS.editor.mutePreview
              }
              className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-card)] border border-[var(--color-border)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer cs-focus-ring transition-[border-color,transform] duration-[var(--duration-fast)]"
            >
              {isMuted ? (
                <VolumeX className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              ) : (
                <Volume2 className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              disabled={locked}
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
              className="inline-flex items-center justify-center w-[var(--touch-target)] h-[var(--touch-target)] rounded-[var(--radius-md)] bg-[var(--color-card)] border border-[var(--color-border)] text-[var(--color-foreground)] hover:border-[var(--color-ring)] active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer cs-focus-ring transition-[border-color,transform] duration-[var(--duration-fast)]"
            >
              {isFullscreen ? (
                <Minimize2 className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
