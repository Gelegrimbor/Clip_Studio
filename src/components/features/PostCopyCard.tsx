import React, { useEffect, useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import { APP_CONFIG } from '../../config/app.config';
import { STRINGS } from '../../content/strings.en';
import type { PostCopy } from '../../types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface PostCopyCardProps {
  postCopy: PostCopy | null;
  disabled?: boolean;
  onChange: (next: PostCopy) => void;
  onCopied: (message: string) => void;
}

function parseHashtagsInput(raw: string): string[] {
  return raw
    .split(/[\s,]+/)
    .map((token) => token.trim())
    .filter(Boolean)
    .map((token) => (token.startsWith('#') ? token : `#${token}`))
    .slice(0, APP_CONFIG.POST_COPY_HASHTAG_COUNT);
}

export const PostCopyCard: React.FC<PostCopyCardProps> = ({
  postCopy,
  disabled = false,
  onChange,
  onCopied,
}) => {
  const caption = postCopy?.caption ?? '';
  const hashtags = postCopy?.hashtags ?? [];
  const hashtagsText = hashtags.join(' ');

  const [hashtagsDraft, setHashtagsDraft] = useState(hashtagsText);
  const [copiedKey, setCopiedKey] = useState<'caption' | 'hashtags' | 'all' | null>(
    null
  );

  useEffect(() => {
    setHashtagsDraft(hashtagsText);
  }, [hashtagsText]);

  const handleCopy = async (
    key: 'caption' | 'hashtags' | 'all',
    text: string
  ) => {
    const clean = text.trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedKey(key);
      onCopied(STRINGS.editor.postCopy.copiedToast);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1500);
    } catch {
      // Clipboard API unavailable
    }
  };

  const isEmptyAi = caption.trim().length === 0 && hashtags.length === 0;
  const fullText = [caption.trim(), hashtagsText.trim()].filter(Boolean).join('\n\n');

  return (
    <Card className="flex flex-col gap-[var(--space-md)]">
      <div className="flex items-center justify-between gap-[var(--space-sm)] border-b border-[var(--color-border)] pb-[var(--space-sm)]">
        <h2 className="text-[length:var(--text-lg)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
          {STRINGS.editor.postCopy.heading}
        </h2>
        <Button
          variant="secondary"
          size="sm"
          disabled={!fullText}
          onClick={() => handleCopy('all', fullText)}
          icon={
            copiedKey === 'all' ? (
              <Check className="w-[var(--icon-sm)] h-[var(--icon-sm)] text-[var(--color-success)]" aria-hidden="true" />
            ) : (
              <Copy className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
            )
          }
        >
          {STRINGS.editor.postCopy.copyAll}
        </Button>
      </div>

      {isEmptyAi && (
        <div className="rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-border)] p-[var(--space-sm)] flex items-start gap-[var(--space-sm)]">
          <Sparkles
            className="w-[var(--icon-sm)] h-[var(--icon-sm)] text-[var(--color-secondary)] shrink-0 mt-[var(--space-2xs)]"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-[var(--space-2xs)]">
            <span className="text-[length:var(--text-xs)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
              {STRINGS.editor.postCopy.emptyTitle}
            </span>
            <p className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
              {STRINGS.editor.postCopy.emptyHint}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-[var(--space-xs)]">
        <div className="flex items-center justify-between gap-[var(--space-sm)]">
          <label
            htmlFor="post-copy-caption"
            className="text-[length:var(--text-xs)] font-[var(--weight-semibold)] text-[var(--color-foreground)]"
          >
            {STRINGS.editor.postCopy.captionLabel}
          </label>
          <div className="flex items-center gap-[var(--space-sm)]">
            <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
              {caption.length}/{APP_CONFIG.POST_COPY_MAX_CHARS}
            </span>
            <button
              type="button"
              disabled={!caption.trim()}
              onClick={() => handleCopy('caption', caption)}
              aria-label={STRINGS.editor.postCopy.copyCaption}
              className="inline-flex items-center gap-[var(--space-2xs)] text-[length:var(--text-xs)] font-[var(--weight-medium)] text-[var(--color-secondary)] hover:underline disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed cs-focus-ring rounded-[var(--radius-sm)]"
            >
              {copiedKey === 'caption' ? (
                <Check className="w-[var(--icon-sm)] h-[var(--icon-sm)] text-[var(--color-success)]" aria-hidden="true" />
              ) : (
                <Copy className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
              )}
              <span>{STRINGS.editor.postCopy.copyCaption}</span>
            </button>
          </div>
        </div>
        <textarea
          id="post-copy-caption"
          rows={3}
          maxLength={APP_CONFIG.POST_COPY_MAX_CHARS}
          disabled={disabled}
          placeholder={STRINGS.editor.postCopy.captionPlaceholder}
          value={caption}
          onChange={(e) =>
            onChange({
              caption: e.target.value.slice(0, APP_CONFIG.POST_COPY_MAX_CHARS),
              hashtags,
            })
          }
          className="w-full p-[var(--space-sm)] bg-[var(--color-muted)] text-[var(--color-foreground)] text-[length:var(--text-sm)] rounded-[var(--radius-md)] border border-[var(--color-border)] focus:border-[var(--color-ring)] cs-focus-ring resize-none disabled:opacity-50"
        />
      </div>

      <div className="flex flex-col gap-[var(--space-xs)]">
        <div className="flex items-center justify-between gap-[var(--space-sm)]">
          <label
            htmlFor="post-copy-hashtags"
            className="text-[length:var(--text-xs)] font-[var(--weight-semibold)] text-[var(--color-foreground)]"
          >
            {STRINGS.editor.postCopy.hashtagsLabel}
          </label>
          <button
            type="button"
            disabled={!hashtagsText.trim()}
            onClick={() => handleCopy('hashtags', hashtagsText)}
            aria-label={STRINGS.editor.postCopy.copyHashtags}
            className="inline-flex items-center gap-[var(--space-2xs)] text-[length:var(--text-xs)] font-[var(--weight-medium)] text-[var(--color-secondary)] hover:underline disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed cs-focus-ring rounded-[var(--radius-sm)]"
          >
            {copiedKey === 'hashtags' ? (
              <Check className="w-[var(--icon-sm)] h-[var(--icon-sm)] text-[var(--color-success)]" aria-hidden="true" />
            ) : (
              <Copy className="w-[var(--icon-sm)] h-[var(--icon-sm)]" aria-hidden="true" />
            )}
            <span>{STRINGS.editor.postCopy.copyHashtags}</span>
          </button>
        </div>
        <input
          id="post-copy-hashtags"
          type="text"
          disabled={disabled}
          placeholder={STRINGS.editor.postCopy.hashtagsPlaceholder}
          value={hashtagsDraft}
          onChange={(e) => {
            const raw = e.target.value;
            setHashtagsDraft(raw);
            onChange({
              caption,
              hashtags: parseHashtagsInput(raw),
            });
          }}
          onBlur={() => setHashtagsDraft(hashtags.join(' '))}
          className="w-full min-h-[var(--touch-target)] px-[var(--space-sm)] py-[var(--space-xs)] bg-[var(--color-muted)] text-[var(--color-foreground)] cs-mono text-[length:var(--text-xs)] rounded-[var(--radius-md)] border border-[var(--color-border)] focus:border-[var(--color-ring)] cs-focus-ring disabled:opacity-50"
        />
      </div>
    </Card>
  );
};
