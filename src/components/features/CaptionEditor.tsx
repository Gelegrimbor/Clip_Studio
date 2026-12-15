import React, { useEffect, useRef } from 'react';
import { Captions, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { APP_CONFIG } from '../../config/app.config';
import { STRINGS } from '../../content/strings.en';
import { nudgeCaptionTimestamps } from '../../lib/captions';
import { formatTimecode } from '../../lib/format';
import type { CaptionLine } from '../../types';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';

interface CaptionEditorProps {
  captions: CaptionLine[];
  currentRelativeSec: number;
  clipDurationSec: number;
  hasSourceAiCaptions: boolean;
  disabled?: boolean;
  onChangeCaptions: (next: CaptionLine[]) => void;
  onSyncAiCaptions?: () => void;
  onSeekTo?: (relativeSec: number) => void;
}

const AutoGrowTextarea: React.FC<{
  value: string;
  disabled?: boolean;
  placeholder: string;
  ariaLabel: string;
  onChange: (value: string) => void;
}> = ({ value, disabled, placeholder, ariaLabel, onChange }) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={ariaLabel}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full p-[var(--space-sm)] bg-[var(--color-background)] text-[var(--color-foreground)] text-[length:var(--text-sm)] leading-[var(--leading-normal)] rounded-[var(--radius-sm)] border border-[var(--color-border)] focus:border-[var(--color-ring)] cs-focus-ring resize-none overflow-hidden disabled:opacity-50"
    />
  );
};

export const CaptionEditor: React.FC<CaptionEditorProps> = ({
  captions,
  currentRelativeSec,
  clipDurationSec,
  hasSourceAiCaptions,
  disabled = false,
  onChangeCaptions,
  onSyncAiCaptions,
  onSeekTo,
}) => {
  const handleAddLine = () => {
    const lastEnd = captions.length > 0 ? captions[captions.length - 1].endSec : 0;
    const startSec = Math.min(Math.max(0, lastEnd), Math.max(0, clipDurationSec - 1));
    const endSec = Math.min(
      clipDurationSec,
      startSec + APP_CONFIG.CAPTION_DEFAULT_LINE_DURATION_SEC
    );
    const nextLine: CaptionLine = {
      id: `cap-${Date.now()}`,
      startSec: Number(startSec.toFixed(1)),
      endSec: Number(Math.max(startSec + 0.5, endSec).toFixed(1)),
      text: '',
    };
    onChangeCaptions([...captions, nextLine]);
  };

  const handleDeleteLine = (id: string) => {
    onChangeCaptions(captions.filter((line) => line.id !== id));
  };

  const handleUpdateLine = (id: string, patch: Partial<CaptionLine>) => {
    onChangeCaptions(
      captions.map((line) => {
        if (line.id !== id) return line;
        const updated = { ...line, ...patch };
        if (updated.endSec <= updated.startSec) {
          updated.endSec = Number((updated.startSec + 0.5).toFixed(1));
        }
        return updated;
      })
    );
  };

  const handleNudge = (deltaSec: number) => {
    onChangeCaptions(nudgeCaptionTimestamps(captions, deltaSec));
  };

  if (captions.length === 0) {
    return (
      <EmptyState
        icon={
          <Captions
            className="w-[var(--icon-md)] h-[var(--icon-md)]"
            aria-hidden="true"
          />
        }
        title={STRINGS.editor.captions.emptyTitle}
        description={STRINGS.editor.captions.emptyDescription}
        action={
          <div className="flex flex-wrap items-center justify-center gap-[var(--space-sm)]">
            <Button
              variant="primary"
              size="sm"
              disabled={disabled}
              onClick={handleAddLine}
              icon={
                <Plus
                  className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                  aria-hidden="true"
                />
              }
            >
              {STRINGS.editor.captions.addLine}
            </Button>
            {hasSourceAiCaptions && onSyncAiCaptions && (
              <Button
                variant="secondary"
                size="sm"
                disabled={disabled}
                onClick={onSyncAiCaptions}
              >
                {STRINGS.editor.captions.syncFromAi}
              </Button>
            )}
          </div>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-[var(--space-md)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-sm)]">
        <span className="text-[length:var(--text-xs)] font-[var(--weight-medium)] text-[var(--color-muted-foreground)]">
          {STRINGS.editor.captions.nudgeLabel}
        </span>
        <div className="flex items-center gap-[var(--space-xs)]">
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={() => handleNudge(-APP_CONFIG.CAPTION_NUDGE_LARGE_SEC)}
          >
            {STRINGS.editor.captions.nudgeMinus1}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={() => handleNudge(-APP_CONFIG.CAPTION_NUDGE_SMALL_SEC)}
          >
            {STRINGS.editor.captions.nudgeMinusHalf}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={() => handleNudge(APP_CONFIG.CAPTION_NUDGE_SMALL_SEC)}
          >
            {STRINGS.editor.captions.nudgePlusHalf}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={() => handleNudge(APP_CONFIG.CAPTION_NUDGE_LARGE_SEC)}
          >
            {STRINGS.editor.captions.nudgePlus1}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-[var(--space-sm)]">
        <AnimatePresence initial={false}>
          {captions.map((line) => {
            const isActive =
              currentRelativeSec >= line.startSec && currentRelativeSec <= line.endSec;

            return (
              <motion.div
                key={line.id}
                layout="position"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className={`rounded-[var(--radius-md)] p-[var(--space-sm)] flex flex-col gap-[var(--space-xs)] bg-[var(--color-muted)] transition-[border-color,background-color] duration-[var(--duration-fast)] ${
                  isActive
                    ? 'border-[length:var(--border-thick)] border-[var(--color-ring)]'
                    : 'border border-[var(--color-border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-[var(--space-xs)]">
                  <div className="flex items-center gap-[var(--space-xs)] flex-wrap">
                    <button
                      type="button"
                      disabled={disabled || !onSeekTo}
                      onClick={() => onSeekTo?.(line.startSec)}
                      title={STRINGS.editor.captions.seekToLineAria}
                      aria-label={`${STRINGS.editor.captions.seekToLineAria} (${formatTimecode(line.startSec)})`}
                      className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] bg-[var(--color-card)] px-[var(--space-sm)] py-[var(--space-2xs)] rounded-[var(--radius-full)] border border-transparent hover:border-[var(--color-ring)] cursor-pointer disabled:cursor-default cs-focus-ring transition-colors duration-[var(--duration-fast)]"
                    >
                      {formatTimecode(line.startSec)}
                    </button>
                    <input
                      type="number"
                      step={0.5}
                      min={0}
                      max={clipDurationSec}
                      disabled={disabled}
                      aria-label={STRINGS.editor.captions.startAria}
                      value={line.startSec}
                      onChange={(e) =>
                        handleUpdateLine(line.id, {
                          startSec: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-[calc(var(--space-3xl)+var(--space-sm))] px-[var(--space-xs)] py-[var(--space-2xs)] bg-[var(--color-background)] text-[var(--color-foreground)] cs-mono text-[length:var(--text-xs)] rounded-[var(--radius-sm)] border border-[var(--color-border)] focus:border-[var(--color-ring)] cs-focus-ring disabled:opacity-50"
                    />
                    <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                      –
                    </span>
                    <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] bg-[var(--color-card)] px-[var(--space-sm)] py-[var(--space-2xs)] rounded-[var(--radius-full)]">
                      {formatTimecode(line.endSec)}
                    </span>
                    <input
                      type="number"
                      step={0.5}
                      min={0.5}
                      max={clipDurationSec}
                      disabled={disabled}
                      aria-label={STRINGS.editor.captions.endAria}
                      value={line.endSec}
                      onChange={(e) =>
                        handleUpdateLine(line.id, {
                          endSec: Math.max(0.5, Number(e.target.value) || 0.5),
                        })
                      }
                      className="w-[calc(var(--space-3xl)+var(--space-sm))] px-[var(--space-xs)] py-[var(--space-2xs)] bg-[var(--color-background)] text-[var(--color-foreground)] cs-mono text-[length:var(--text-xs)] rounded-[var(--radius-sm)] border border-[var(--color-border)] focus:border-[var(--color-ring)] cs-focus-ring disabled:opacity-50"
                    />
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    aria-label={STRINGS.editor.captions.deleteAria}
                    onClick={() => handleDeleteLine(line.id)}
                    icon={
                      <Trash2
                        className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                        aria-hidden="true"
                      />
                    }
                  />
                </div>

                <AutoGrowTextarea
                  value={line.text}
                  disabled={disabled}
                  placeholder={STRINGS.editor.captions.textPlaceholder}
                  ariaLabel={STRINGS.editor.captions.textAria}
                  onChange={(text) => handleUpdateLine(line.id, { text })}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={handleAddLine}
        className="w-full"
        icon={
          <Plus
            className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
            aria-hidden="true"
          />
        }
      >
        {STRINGS.editor.captions.addLine}
      </Button>
    </div>
  );
};
