import React, { useRef, useState } from 'react';
import { formatTimecode } from '../../lib/format';

export interface ScrubberSegment {
  id: string;
  start: number;
  end: number;
  active?: boolean;
}

interface TimelineScrubberProps {
  currentSec: number;
  durationSec: number;
  disabled?: boolean;
  ariaLabel: string;
  segments?: ScrubberSegment[];
  onSeek: (targetSec: number) => void;
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
}

export const TimelineScrubber: React.FC<TimelineScrubberProps> = ({
  currentSec,
  durationSec,
  disabled = false,
  ariaLabel,
  segments,
  onSeek,
  onScrubStart,
  onScrubEnd,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hoverSec, setHoverSec] = useState<number | null>(null);
  const [hoverPct, setHoverPct] = useState<number>(0);

  const safeDuration = Math.max(0.1, durationSec);
  const clampedCurrent = Math.max(0, Math.min(safeDuration, currentSec));
  const progressPct = (clampedCurrent / safeDuration) * 100;

  const clientXToTime = (clientX: number): { sec: number; pct: number } => {
    const el = trackRef.current;
    if (!el) return { sec: 0, pct: 0 };
    const rect = el.getBoundingClientRect();
    const ratio = rect.width > 0 ? Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) : 0;
    return {
      sec: ratio * safeDuration,
      pct: ratio * 100,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    onScrubStart?.();
    const { sec, pct } = clientXToTime(e.clientX);
    setHoverSec(sec);
    setHoverPct(pct);
    onSeek(sec);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    const { sec, pct } = clientXToTime(e.clientX);
    setHoverSec(sec);
    setHoverPct(pct);
    if (isDragging) {
      onSeek(sec);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    onScrubEnd?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const step = e.shiftKey ? 5 : 1;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onSeek(Math.max(0, clampedCurrent - step));
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onSeek(Math.min(safeDuration, clampedCurrent + step));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSeek(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSeek(safeDuration);
    }
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={Math.round(safeDuration)}
      aria-valuenow={Math.round(clampedCurrent)}
      aria-valuetext={formatTimecode(clampedCurrent)}
      aria-disabled={disabled || undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => {
        if (!isDragging) setHoverSec(null);
      }}
      onKeyDown={handleKeyDown}
      className={`group relative w-full h-[var(--scrubber-hit-height)] flex items-center select-none touch-none cs-focus-ring rounded-[var(--radius-full)] ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      {hoverSec !== null && !disabled && (
        <span
          style={{ left: `${Math.max(6, Math.min(94, hoverPct))}%` }}
          className="pointer-events-none absolute -top-[var(--space-lg)] -translate-x-1/2 cs-mono text-[length:var(--text-xs)] text-[var(--color-foreground)] bg-[var(--color-card)] border border-[var(--color-border-strong)] px-[var(--space-xs)] py-[var(--space-2xs)] rounded-[var(--radius-sm)] shadow-[var(--shadow-md)] whitespace-nowrap"
        >
          {formatTimecode(hoverSec)}
        </span>
      )}

      <div className="relative w-full h-[var(--scrubber-track-height)] group-hover:h-[var(--scrubber-track-hover-height)] transition-[height] duration-[var(--duration-fast)] rounded-[var(--radius-full)] bg-[var(--color-muted)] border border-[var(--color-border)] overflow-hidden">
        {segments?.map((seg) => {
          const leftPct = (Math.max(0, seg.start) / safeDuration) * 100;
          const widthPct = Math.max(
            2,
            ((Math.min(safeDuration, seg.end) - Math.max(0, seg.start)) / safeDuration) * 100
          );
          return (
            <span
              key={seg.id}
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              className={`absolute top-0 bottom-0 rounded-[var(--radius-full)] transition-opacity duration-[var(--duration-fast)] ${
                seg.active
                  ? 'bg-[var(--color-secondary)] opacity-55'
                  : 'bg-[var(--color-secondary)] opacity-25'
              }`}
            />
          );
        })}

        <div
          style={{ width: `${progressPct}%` }}
          className="absolute inset-y-0 left-0 bg-[var(--color-primary)] rounded-[var(--radius-full)]"
        />
      </div>

      <span
        style={{ left: `${progressPct}%` }}
        className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-[var(--scrubber-thumb-size)] h-[var(--scrubber-thumb-size)] rounded-[var(--radius-full)] bg-[var(--color-on-primary)] border-[length:var(--border-thick)] border-[var(--color-primary)] shadow-[var(--shadow-md)] transition-transform duration-[var(--duration-fast)] ease-[var(--ease-spring)] ${
          isDragging ? 'scale-125' : 'scale-0 group-hover:scale-100 group-focus-visible:scale-100'
        }`}
      />
    </div>
  );
};
