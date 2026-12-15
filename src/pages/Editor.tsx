import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Cloud, Eye, Film, ImagePlus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CaptionEditor } from '../components/features/CaptionEditor';
import { ExportBar } from '../components/features/ExportBar';
import { PostCopyCard } from '../components/features/PostCopyCard';
import {
  PreviewCanvas,
  type PreviewSeekRequest,
} from '../components/features/PreviewCanvas';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Slider } from '../components/ui/Slider';
import {
  APP_CONFIG,
  ASPECT_PRESETS,
  ASPECT_PRESET_LIST,
} from '../config/app.config';
import { BRAND_PRESETS, BRAND_PRESET_LIST } from '../config/branding.config';
import {
  HOOK_ANIMATION_LIST,
  MOTION_PRESET_LIST,
} from '../config/motionPresets.config';
import { STRINGS } from '../content/strings.en';
import { formatTimecode } from '../lib/format';
import { detectSupportedExportCodec, exportVerticalVideo } from '../lib/video';
import type {
  AspectRatioId,
  BrandId,
  CaptionLine,
  CaptionStyleId,
  CloudSaveStatus,
  ExportFormat,
  ExportStatus,
  FramingSettings,
  HookAnimationId,
  PostCopy,
  SessionExport,
  VideoAsset,
} from '../types';

interface EditorPageProps {
  asset: VideoAsset | null;
  framing: FramingSettings;
  hookText: string;
  hookAnimation: HookAnimationId;
  captions: CaptionLine[];
  captionStyle: CaptionStyleId;
  showProgressBar: boolean;
  aspectRatio: AspectRatioId;
  postCopy: PostCopy | null;
  hasSourceAiCaptions: boolean;
  brand: BrandId;
  exportStatus: ExportStatus;
  cloudStatus: CloudSaveStatus;
  canSaveProject: boolean;
  onSaveProject: () => void;
  onChangeFraming: (next: FramingSettings) => void;
  onChangeHookText: (next: string) => void;
  onChangeHookAnimation: (next: HookAnimationId) => void;
  onChangeCaptions: (next: CaptionLine[]) => void;
  onChangeCaptionStyle: (next: CaptionStyleId) => void;
  onChangeShowProgressBar: (next: boolean) => void;
  onChangeAspectRatio: (next: AspectRatioId) => void;
  onChangePostCopy: (next: PostCopy) => void;
  onSyncAiCaptions: () => void;
  onChangeBrand: (next: BrandId) => void;
  onChangeExportStatus: (status: ExportStatus) => void;
  onBackToUpload: () => void;
  onExportComplete: (item: SessionExport) => void;
  onToast: (variant: 'success' | 'error' | 'info', message: string) => void;
}

type InspectorTab = 'captions' | 'hook' | 'branding';

export const EditorPage: React.FC<EditorPageProps> = ({
  asset,
  framing,
  hookText,
  hookAnimation,
  captions,
  captionStyle,
  showProgressBar,
  aspectRatio,
  postCopy,
  hasSourceAiCaptions,
  brand,
  exportStatus,
  cloudStatus,
  canSaveProject,
  onSaveProject,
  onChangeFraming,
  onChangeHookText,
  onChangeHookAnimation,
  onChangeCaptions,
  onChangeCaptionStyle,
  onChangeShowProgressBar,
  onChangeAspectRatio,
  onChangePostCopy,
  onSyncAiCaptions,
  onChangeBrand,
  onChangeExportStatus,
  onBackToUpload,
  onExportComplete,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('captions');
  const [currentRelativeSec, setCurrentRelativeSec] = useState(0);
  const [seekRequest, setSeekRequest] = useState<PreviewSeekRequest | null>(null);
  const [previewEndCard, setPreviewEndCard] = useState(false);

  const [trimStartDraft, setTrimStartDraft] = useState(String(framing.trimStartSec));
  const [trimEndDraft, setTrimEndDraft] = useState(String(framing.trimEndSec));

  const [watermarkImg, setWatermarkImg] = useState<HTMLImageElement | null>(null);
  const [watermarkName, setWatermarkName] = useState<string | null>(null);
  const [watermarkError, setWatermarkError] = useState<string | null>(null);
  const watermarkInputRef = useRef<HTMLInputElement>(null);
  const watermarkUrlRef = useRef<string | null>(null);

  const [exportProgress, setExportProgress] = useState(0);
  const [exportedResult, setExportedResult] = useState<{
    blobUrl: string;
    fileName: string;
    sizeBytes: number;
    format: ExportFormat;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const codecInfo = useMemo(() => detectSupportedExportCodec(), []);
  const activePreset = BRAND_PRESETS[brand] ?? BRAND_PRESETS.none;

  useEffect(() => {
    setTrimStartDraft(String(framing.trimStartSec));
    setTrimEndDraft(String(framing.trimEndSec));
  }, [framing.trimStartSec, framing.trimEndSec]);

  useEffect(() => {
    if (brand === 'none') {
      setPreviewEndCard(false);
    }
  }, [brand]);

  useEffect(() => {
    return () => {
      if (watermarkUrlRef.current) {
        URL.revokeObjectURL(watermarkUrlRef.current);
      }
    };
  }, []);

  if (!asset) {
    return (
      <main className="flex-1 max-w-[var(--content-narrow)] w-full mx-auto px-[var(--space-md)] py-[var(--space-2xl)]">
        <EmptyState
          icon={
            <Film
              className="w-[var(--icon-md)] h-[var(--icon-md)]"
              aria-hidden="true"
            />
          }
          title={STRINGS.editor.noClipTitle}
          description={STRINGS.editor.noClipDescription}
          action={
            <Button
              variant="primary"
              onClick={onBackToUpload}
              icon={
                <ArrowLeft
                  className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                  aria-hidden="true"
                />
              }
            >
              {STRINGS.editor.goToUpload}
            </Button>
          }
        />
      </main>
    );
  }

  const isLocked = exportStatus === 'exporting';
  const clipDuration = Math.max(
    APP_CONFIG.MIN_TRIM_DURATION_SEC,
    framing.trimEndSec - framing.trimStartSec
  );

  const markEdited = () => {
    if (exportStatus === 'done') {
      onChangeExportStatus('idle');
    }
  };

  const clampTrimStart = (rawStart: number) => {
    markEdited();
    const safeStart = Math.max(
      0,
      Math.min(rawStart, asset.durationSec - APP_CONFIG.MIN_TRIM_DURATION_SEC)
    );
    let nextEnd = framing.trimEndSec;
    if (nextEnd - safeStart < APP_CONFIG.MIN_TRIM_DURATION_SEC) {
      nextEnd = Math.min(asset.durationSec, safeStart + APP_CONFIG.MIN_TRIM_DURATION_SEC);
    } else if (nextEnd - safeStart > APP_CONFIG.MAX_OUTPUT_DURATION_SEC) {
      nextEnd = Math.min(asset.durationSec, safeStart + APP_CONFIG.MAX_OUTPUT_DURATION_SEC);
    }
    onChangeFraming({
      ...framing,
      trimStartSec: Math.round(safeStart),
      trimEndSec: Math.round(nextEnd),
    });
  };

  const clampTrimEnd = (rawEnd: number) => {
    markEdited();
    const minEnd = framing.trimStartSec + APP_CONFIG.MIN_TRIM_DURATION_SEC;
    const maxEnd = Math.min(
      asset.durationSec,
      framing.trimStartSec + APP_CONFIG.MAX_OUTPUT_DURATION_SEC
    );
    const safeEnd = Math.max(minEnd, Math.min(rawEnd, maxEnd));
    onChangeFraming({
      ...framing,
      trimEndSec: Math.round(safeEnd),
    });
  };

  const handleReset = () => {
    if (isLocked) return;
    markEdited();
    onChangeFraming({
      trimStartSec: 0,
      trimEndSec: Math.min(asset.durationSec, APP_CONFIG.DEFAULT_TRIM_DURATION_SEC),
      cropOffset: APP_CONFIG.CROP_OFFSET_DEFAULT,
      zoom: APP_CONFIG.ZOOM_DEFAULT,
      backgroundBlur: APP_CONFIG.BACKGROUND_BLUR_PX,
      backgroundDim: APP_CONFIG.BACKGROUND_DIM_DEFAULT,
      audioBoostDb: APP_CONFIG.GAIN_DB_DEFAULT,
      motionPreset: APP_CONFIG.DEFAULT_MOTION_PRESET,
    });
  };

  const handleWatermarkChange = (file: File) => {
    setWatermarkError(null);
    const isPng =
      (APP_CONFIG.ACCEPTED_WATERMARK_MIME_TYPES as readonly string[]).includes(
        file.type
      ) || file.name.toLowerCase().endsWith('.png');
    if (!isPng) {
      setWatermarkError(STRINGS.editor.watermarkInvalid);
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (watermarkUrlRef.current) {
        URL.revokeObjectURL(watermarkUrlRef.current);
      }
      watermarkUrlRef.current = url;
      markEdited();
      setWatermarkImg(img);
      setWatermarkName(file.name);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setWatermarkError(STRINGS.editor.watermarkInvalid);
    };
    img.src = url;
  };

  const handleStartExport = async () => {
    setPreviewEndCard(false);
    onChangeExportStatus('exporting');
    setExportProgress(0);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const result = await exportVerticalVideo({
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
        onProgress: setExportProgress,
        signal: controller.signal,
      });

      setExportedResult({
        blobUrl: result.blobUrl,
        fileName: result.fileName,
        sizeBytes: result.sizeBytes,
        format: result.format,
      });
      onChangeExportStatus('done');
      onToast('success', STRINGS.exportBar.toastSuccess);

      onExportComplete({
        id: `exp-${Date.now()}`,
        title: hookText.trim() || asset.fileName,
        fileName: result.fileName,
        durationSec: result.durationSec,
        format: result.format,
        sizeBytes: result.sizeBytes,
        blobUrl: result.blobUrl,
        createdAtLabel: 'Just now',
        thumbnailUrl: result.thumbnailUrl,
      });
    } catch (err) {
      onChangeExportStatus('idle');
      setExportProgress(0);
      if ((err as DOMException)?.name === 'AbortError') {
        onToast('info', STRINGS.exportBar.toastCancelled);
      } else {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        onToast('error', `${STRINGS.exportBar.toastErrorPrefix}${msg}`);
      }
    }
  };

  const handleCancelExport = () => {
    abortControllerRef.current?.abort();
  };

  const handleDownload = () => {
    if (!exportedResult) return;
    const link = document.createElement('a');
    link.href = exportedResult.blobUrl;
    link.download = exportedResult.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const maxTrimEnd = Math.min(
    asset.durationSec,
    framing.trimStartSec + APP_CONFIG.MAX_OUTPUT_DURATION_SEC
  );
  const aspectSpec = ASPECT_PRESETS[aspectRatio] ?? ASPECT_PRESETS['9:16'];
  const aspectBadgeText = `${aspectSpec.width}×${aspectSpec.height}`;

  return (
    <>
      <main className="flex-1 max-w-[var(--content-max)] w-full mx-auto px-[var(--space-md)] lg:px-[var(--space-lg)] py-[var(--space-lg)]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[var(--space-lg)] items-start">
          {/* Controls: order-3 on mobile (<1024px), order-1 on desktop */}
          <section
            aria-label={STRINGS.editor.framingTitle}
            className="order-3 lg:order-1 lg:col-span-3"
          >
            <Card className="flex flex-col gap-[var(--space-lg)]">
              <div className="flex flex-col gap-[var(--space-sm)] border-b border-[var(--color-border)] pb-[var(--space-sm)]">
                <div className="flex items-center justify-between gap-[var(--space-sm)]">
                  <h1 className="text-[length:var(--text-lg)] font-[var(--weight-semibold)]">
                    {STRINGS.editor.framingTitle}
                  </h1>
                  {isLocked ? (
                    <span className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                      {STRINGS.editor.controlsLocked}
                    </span>
                  ) : (
                    <Button variant="ghost" size="sm" onClick={handleReset}>
                      {STRINGS.editor.resetControls}
                    </Button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-[var(--space-sm)]">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!canSaveProject || isLocked}
                    loading={cloudStatus === 'saving'}
                    title={!canSaveProject ? STRINGS.editor.cloudUnavailableNote : undefined}
                    onClick={onSaveProject}
                    className="w-full"
                    icon={
                      <Cloud
                        className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                        aria-hidden="true"
                      />
                    }
                  >
                    {cloudStatus === 'saving'
                      ? STRINGS.editor.savingProject
                      : STRINGS.editor.saveProject}
                  </Button>
                </div>
                {cloudStatus === 'unavailable' && (
                  <span className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                    {STRINGS.editor.cloudUnavailableNote}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-[var(--space-sm)]">
                <div className="flex items-center justify-between gap-[var(--space-sm)]">
                  <span className="text-[length:var(--text-sm)] font-[var(--weight-semibold)]">
                    {STRINGS.editor.trimLabel}
                  </span>
                  <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] bg-[var(--color-muted)] px-[var(--space-sm)] py-[var(--space-2xs)] rounded-[var(--radius-full)]">
                    {formatTimecode(framing.trimStartSec)} –{' '}
                    {formatTimecode(framing.trimEndSec)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-[var(--space-sm)]">
                  <Input
                    label={STRINGS.editor.trimStartLabel}
                    type="number"
                    min={0}
                    max={Math.max(0, asset.durationSec - APP_CONFIG.MIN_TRIM_DURATION_SEC)}
                    value={trimStartDraft}
                    disabled={isLocked}
                    onChange={(e) => setTrimStartDraft(e.target.value)}
                    onBlur={() => {
                      const parsed = Number(trimStartDraft);
                      if (trimStartDraft.trim() === '' || Number.isNaN(parsed)) {
                        setTrimStartDraft(String(framing.trimStartSec));
                      } else {
                        clampTrimStart(parsed);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        (e.currentTarget as HTMLInputElement).blur();
                      }
                    }}
                  />
                  <Input
                    label={STRINGS.editor.trimEndLabel}
                    type="number"
                    min={framing.trimStartSec + APP_CONFIG.MIN_TRIM_DURATION_SEC}
                    max={maxTrimEnd}
                    value={trimEndDraft}
                    disabled={isLocked}
                    onChange={(e) => setTrimEndDraft(e.target.value)}
                    onBlur={() => {
                      const parsed = Number(trimEndDraft);
                      if (trimEndDraft.trim() === '' || Number.isNaN(parsed)) {
                        setTrimEndDraft(String(framing.trimEndSec));
                      } else {
                        clampTrimEnd(parsed);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        (e.currentTarget as HTMLInputElement).blur();
                      }
                    }}
                  />
                </div>

                <Slider
                  label={STRINGS.editor.trimStartLabel}
                  valueLabel={formatTimecode(framing.trimStartSec)}
                  min={0}
                  max={Math.max(0, asset.durationSec - APP_CONFIG.MIN_TRIM_DURATION_SEC)}
                  step={1}
                  value={framing.trimStartSec}
                  disabled={isLocked}
                  onChange={(e) => clampTrimStart(Number(e.target.value))}
                />

                <Slider
                  label={STRINGS.editor.trimEndLabel}
                  valueLabel={formatTimecode(framing.trimEndSec)}
                  hint={STRINGS.editor.trimMaxHint}
                  min={framing.trimStartSec + APP_CONFIG.MIN_TRIM_DURATION_SEC}
                  max={Math.max(
                    framing.trimStartSec + APP_CONFIG.MIN_TRIM_DURATION_SEC,
                    maxTrimEnd
                  )}
                  step={1}
                  value={framing.trimEndSec}
                  disabled={isLocked}
                  onChange={(e) => clampTrimEnd(Number(e.target.value))}
                />
              </div>

              <Slider
                label={STRINGS.editor.cropOffsetLabel}
                valueLabel={`${framing.cropOffset > 0 ? '+' : ''}${framing.cropOffset}%`}
                min={APP_CONFIG.CROP_OFFSET_MIN}
                max={APP_CONFIG.CROP_OFFSET_MAX}
                step={APP_CONFIG.CROP_OFFSET_STEP}
                value={framing.cropOffset}
                disabled={isLocked}
                onChange={(e) => {
                  markEdited();
                  onChangeFraming({
                    ...framing,
                    cropOffset: Number(e.target.value),
                  });
                }}
              />

              <Slider
                label={STRINGS.editor.zoomLabel}
                valueLabel={`${framing.zoom.toFixed(2)}x`}
                min={APP_CONFIG.ZOOM_MIN}
                max={APP_CONFIG.ZOOM_MAX}
                step={APP_CONFIG.ZOOM_STEP}
                value={framing.zoom}
                disabled={isLocked}
                onChange={(e) => {
                  markEdited();
                  onChangeFraming({
                    ...framing,
                    zoom: Number(e.target.value),
                  });
                }}
              />

              <Slider
                label={STRINGS.editor.backgroundBlurLabel}
                valueLabel={`${framing.backgroundBlur}px`}
                hint={STRINGS.editor.backgroundBlurHint}
                min={APP_CONFIG.BACKGROUND_BLUR_MIN_PX}
                max={APP_CONFIG.BACKGROUND_BLUR_MAX_PX}
                step={APP_CONFIG.BACKGROUND_BLUR_STEP_PX}
                value={framing.backgroundBlur}
                disabled={isLocked}
                onChange={(e) => {
                  markEdited();
                  onChangeFraming({
                    ...framing,
                    backgroundBlur: Number(e.target.value),
                  });
                }}
              />

              <Slider
                label={STRINGS.editor.backgroundDimLabel}
                valueLabel={`${framing.backgroundDim}%`}
                hint={STRINGS.editor.backgroundDimHint}
                min={APP_CONFIG.BACKGROUND_DIM_MIN}
                max={APP_CONFIG.BACKGROUND_DIM_MAX}
                step={APP_CONFIG.BACKGROUND_DIM_STEP}
                value={framing.backgroundDim}
                disabled={isLocked}
                onChange={(e) => {
                  markEdited();
                  onChangeFraming({
                    ...framing,
                    backgroundDim: Number(e.target.value),
                  });
                }}
              />

              <div className="flex flex-col gap-[var(--space-xs)]">
                <span className="text-[length:var(--text-sm)] font-[var(--weight-semibold)]">
                  {STRINGS.editor.aspectLabel}
                </span>
                <div className="grid grid-cols-3 gap-[var(--space-xs)]">
                  {ASPECT_PRESET_LIST.map((preset) => {
                    const selected = aspectRatio === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={isLocked}
                        aria-pressed={selected}
                        onClick={() => {
                          markEdited();
                          onChangeAspectRatio(preset.id);
                        }}
                        className={`min-h-[var(--touch-target)] px-[var(--space-xs)] rounded-[var(--radius-md)] cs-mono text-[length:var(--text-xs)] font-[var(--weight-semibold)] transition-[border-color,background-color,color] duration-[var(--duration-fast)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed cs-focus-ring ${
                          selected
                            ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] border border-transparent'
                            : 'bg-[var(--color-muted)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-ring)]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-[var(--space-xs)]">
                <span className="text-[length:var(--text-sm)] font-[var(--weight-semibold)]">
                  {STRINGS.editor.motionLabel}
                </span>
                <div className="grid grid-cols-2 gap-[var(--space-xs)]">
                  {MOTION_PRESET_LIST.map((preset) => {
                    const selected = framing.motionPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={isLocked}
                        title={preset.description}
                        aria-pressed={selected}
                        onClick={() => {
                          markEdited();
                          onChangeFraming({
                            ...framing,
                            motionPreset: preset.id,
                          });
                        }}
                        className={`min-h-[var(--touch-target)] px-[var(--space-sm)] rounded-[var(--radius-md)] text-[length:var(--text-xs)] font-[var(--weight-semibold)] transition-[border-color,background-color,color] duration-[var(--duration-fast)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed cs-focus-ring ${
                          selected
                            ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] border border-transparent'
                            : 'bg-[var(--color-muted)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-ring)]'
                        }`}
                      >
                        {preset.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Slider
                label={STRINGS.editor.audioBoostLabel}
                valueLabel={`+${framing.audioBoostDb} dB`}
                hint={STRINGS.editor.audioBoostHint}
                min={APP_CONFIG.GAIN_DB_MIN}
                max={APP_CONFIG.GAIN_DB_MAX}
                step={APP_CONFIG.GAIN_DB_STEP}
                value={framing.audioBoostDb}
                disabled={isLocked}
                onChange={(e) => {
                  markEdited();
                  onChangeFraming({
                    ...framing,
                    audioBoostDb: Number(e.target.value),
                  });
                }}
              />

              <div className="flex items-center justify-between gap-[var(--space-sm)] pt-[var(--space-xs)] border-t border-[var(--color-border)]">
                <div className="flex flex-col">
                  <span
                    id="progress-bar-toggle-label"
                    className="text-[length:var(--text-sm)] font-[var(--weight-semibold)] text-[var(--color-foreground)]"
                  >
                    {STRINGS.editor.progressBarLabel}
                  </span>
                  <span className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                    {STRINGS.editor.progressBarHint}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showProgressBar}
                  aria-labelledby="progress-bar-toggle-label"
                  disabled={isLocked}
                  onClick={() => {
                    markEdited();
                    onChangeShowProgressBar(!showProgressBar);
                  }}
                  className={`relative inline-flex items-center w-[var(--touch-target-lg)] h-[var(--space-lg)] rounded-[var(--radius-full)] border transition-colors duration-[var(--duration-fast)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed cs-focus-ring shrink-0 ${
                    showProgressBar
                      ? 'bg-[var(--color-primary)] border-transparent justify-end'
                      : 'bg-[var(--color-muted)] border-[var(--color-border-strong)] justify-start'
                  }`}
                >
                  <span className="w-[var(--slider-thumb-size)] h-[var(--slider-thumb-size)] mx-[var(--space-2xs)] rounded-[var(--radius-full)] bg-[var(--color-on-primary)] shadow-[var(--shadow-sm)]" />
                </button>
              </div>
            </Card>
          </section>

          {/* Preview: order-1 on mobile (<1024px), order-2 on desktop */}
          <section
            aria-label={STRINGS.editor.previewAria}
            className="order-1 lg:order-2 lg:col-span-5 flex flex-col items-center"
          >
            <PreviewCanvas
              asset={asset}
              framing={framing}
              hookText={hookText}
              hookAnimation={hookAnimation}
              captions={captions}
              captionStyle={captionStyle}
              showProgressBar={showProgressBar}
              aspectRatio={aspectRatio}
              brand={brand}
              watermarkImg={watermarkImg}
              previewEndCard={previewEndCard}
              locked={isLocked}
              seekRequest={seekRequest}
              onRelativeTimeChange={setCurrentRelativeSec}
            />
          </section>

          {/* Tabs + Post Copy: order-2 on mobile (<1024px), order-3 on desktop */}
          <section
            aria-label={STRINGS.editor.inspectorAria}
            className="order-2 lg:order-3 lg:col-span-4 flex flex-col gap-[var(--space-md)]"
          >
            <Card className="flex flex-col gap-[var(--space-md)]">
              <div
                role="tablist"
                aria-label={STRINGS.editor.inspectorAria}
                className="grid grid-cols-3 gap-[var(--space-xs)] p-[var(--space-xs)] rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-border)]"
              >
                {(['captions', 'hook', 'branding'] as InspectorTab[]).map((tab) => {
                  const selected = activeTab === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(tab)}
                      className={`relative min-h-[var(--touch-target)] px-[var(--space-sm)] rounded-[var(--radius-sm)] text-[length:var(--text-sm)] font-[var(--weight-semibold)] transition-colors duration-[var(--duration-fast)] cursor-pointer cs-focus-ring whitespace-nowrap ${
                        selected
                          ? 'text-[var(--color-on-primary)]'
                          : 'text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)]'
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="editor-inspector-tab"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-[var(--radius-sm)] bg-[var(--color-primary)]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{STRINGS.editor.tabs[tab]}</span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {activeTab === 'captions' && (
                  <motion.div
                    key="captions"
                    role="tabpanel"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <CaptionEditor
                      captions={captions}
                      captionStyle={captionStyle}
                      currentRelativeSec={currentRelativeSec}
                      clipDurationSec={clipDuration}
                      hasSourceAiCaptions={hasSourceAiCaptions}
                      disabled={isLocked}
                      onChangeCaptions={(next) => {
                        markEdited();
                        onChangeCaptions(next);
                      }}
                      onChangeCaptionStyle={(style) => {
                        markEdited();
                        onChangeCaptionStyle(style);
                      }}
                      onSyncAiCaptions={() => {
                        markEdited();
                        onSyncAiCaptions();
                      }}
                      onSeekTo={(sec) => {
                        setPreviewEndCard(false);
                        setSeekRequest({ sec, seq: Date.now() });
                      }}
                    />
                  </motion.div>
                )}

                {activeTab === 'hook' && (
                  <motion.div
                    key="hook"
                    role="tabpanel"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="flex flex-col gap-[var(--space-md)]"
                  >
                    <div className="flex flex-col gap-[var(--space-sm)]">
                      <label
                        htmlFor="hook-text-input"
                        className="text-[length:var(--text-sm)] font-[var(--weight-semibold)]"
                      >
                        {STRINGS.editor.hookLabel}
                      </label>
                      <textarea
                        id="hook-text-input"
                        rows={3}
                        disabled={isLocked}
                        placeholder={STRINGS.editor.hookPlaceholder}
                        value={hookText}
                        onChange={(e) => {
                          markEdited();
                          onChangeHookText(e.target.value);
                        }}
                        className="w-full p-[var(--space-md)] bg-[var(--color-muted)] text-[var(--color-foreground)] text-[length:var(--text-base)] rounded-[var(--radius-md)] border border-[var(--color-border)] focus:border-[var(--color-ring)] cs-focus-ring resize-none disabled:opacity-50"
                      />
                      <p className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                        {STRINGS.editor.hookHint}
                      </p>
                    </div>

                    <div className="flex flex-col gap-[var(--space-xs)] pt-[var(--space-sm)] border-t border-[var(--color-border)]">
                      <span className="text-[length:var(--text-sm)] font-[var(--weight-semibold)]">
                        {STRINGS.editor.hookAnimLabel}
                      </span>
                      <div className="grid grid-cols-3 gap-[var(--space-xs)]">
                        {HOOK_ANIMATION_LIST.map((anim) => {
                          const selected = hookAnimation === anim.id;
                          return (
                            <button
                              key={anim.id}
                              type="button"
                              disabled={isLocked}
                              aria-pressed={selected}
                              onClick={() => {
                                markEdited();
                                onChangeHookAnimation(anim.id);
                                setPreviewEndCard(false);
                                setSeekRequest({ sec: 0, seq: Date.now() });
                              }}
                              className={`min-h-[var(--touch-target)] px-[var(--space-xs)] rounded-[var(--radius-md)] text-[length:var(--text-xs)] font-[var(--weight-semibold)] transition-[border-color,background-color,color] duration-[var(--duration-fast)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed cs-focus-ring ${
                                selected
                                  ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] border border-transparent'
                                  : 'bg-[var(--color-muted)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:border-[var(--color-ring)]'
                              }`}
                            >
                              {anim.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeTab === 'branding' && (
                  <motion.div
                    key="branding"
                    role="tabpanel"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="flex flex-col gap-[var(--space-lg)]"
                  >
                  <div className="flex flex-col gap-[var(--space-xs)]">
                    <label
                      htmlFor="editor-brand-select"
                      className="text-[length:var(--text-sm)] font-[var(--weight-semibold)]"
                    >
                      {STRINGS.editor.branding.presetLabel}
                    </label>
                    <select
                      id="editor-brand-select"
                      disabled={isLocked}
                      value={brand}
                      onChange={(e) => {
                        markEdited();
                        onChangeBrand(e.target.value as BrandId);
                      }}
                      className="w-full min-h-[var(--touch-target)] px-[var(--space-md)] py-[var(--space-sm)] bg-[var(--color-muted)] text-[var(--color-foreground)] text-[length:var(--text-base)] rounded-[var(--radius-md)] border border-[var(--color-border)] focus:border-[var(--color-ring)] cs-focus-ring cursor-pointer disabled:opacity-50"
                    >
                      {BRAND_PRESET_LIST.map((preset) => (
                        <option
                          key={preset.id}
                          value={preset.id}
                          className="bg-[var(--color-card)] text-[var(--color-foreground)]"
                        >
                          {preset.name}
                        </option>
                      ))}
                    </select>
                    <p className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                      {STRINGS.editor.branding.presetHint}
                    </p>
                  </div>

                  <div className="rounded-[var(--radius-md)] bg-[var(--color-muted)] border border-[var(--color-border)] p-[var(--space-md)] flex flex-col gap-[var(--space-sm)]">
                    <div className="flex items-center justify-between gap-[var(--space-sm)]">
                      <span className="text-[length:var(--text-sm)] font-[var(--weight-semibold)] text-[var(--color-foreground)]">
                        {brand === 'none'
                          ? activePreset.name
                          : STRINGS.editor.branding.endCardTitle}
                      </span>
                      {brand !== 'none' && (
                        <span
                          style={{
                            backgroundColor: `var(${activePreset.badgeColorVar})`,
                            color: `var(${activePreset.onBadgeColorVar})`,
                          }}
                          className="cs-mono text-[length:var(--text-xs)] font-[var(--weight-semibold)] px-[var(--space-sm)] py-[var(--space-2xs)] rounded-[var(--radius-sm)]"
                        >
                          {activePreset.watermarkText}
                        </span>
                      )}
                    </div>
                    <p className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                      {brand === 'none'
                        ? STRINGS.editor.branding.endCardNone
                        : activePreset.tagline}
                    </p>
                    {brand !== 'none' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isLocked}
                        onClick={() => setPreviewEndCard((v) => !v)}
                        icon={
                          <Eye
                            className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                            aria-hidden="true"
                          />
                        }
                      >
                        {previewEndCard
                          ? STRINGS.editor.branding.hideEndCard
                          : STRINGS.editor.branding.previewEndCard}
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-col gap-[var(--space-xs)] pt-[var(--space-sm)] border-t border-[var(--color-border)]">
                    <span className="text-[length:var(--text-sm)] font-[var(--weight-semibold)]">
                      {STRINGS.editor.watermarkLabel}
                    </span>
                    <p className="text-[length:var(--text-xs)] text-[var(--color-muted-foreground)]">
                      {STRINGS.editor.watermarkHint}
                    </p>
                    <input
                      ref={watermarkInputRef}
                      type="file"
                      accept="image/png,.png"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleWatermarkChange(file);
                        e.target.value = '';
                      }}
                    />
                    <div className="flex items-center gap-[var(--space-sm)] pt-[var(--space-xs)]">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isLocked}
                        onClick={() => watermarkInputRef.current?.click()}
                        icon={
                          <ImagePlus
                            className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                            aria-hidden="true"
                          />
                        }
                      >
                        {STRINGS.editor.watermarkChoose}
                      </Button>
                      {watermarkName && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isLocked}
                          aria-label={STRINGS.editor.watermarkRemove}
                          onClick={() => {
                            markEdited();
                            if (watermarkUrlRef.current) {
                              URL.revokeObjectURL(watermarkUrlRef.current);
                              watermarkUrlRef.current = null;
                            }
                            setWatermarkImg(null);
                            setWatermarkName(null);
                          }}
                          icon={
                            <Trash2
                              className="w-[var(--icon-sm)] h-[var(--icon-sm)]"
                              aria-hidden="true"
                            />
                          }
                        />
                      )}
                    </div>
                    {watermarkName && (
                      <span className="cs-mono text-[length:var(--text-xs)] text-[var(--color-secondary)] truncate">
                        {watermarkName}
                      </span>
                    )}
                    {watermarkError && (
                      <span
                        role="alert"
                        className="text-[length:var(--text-xs)] text-[var(--color-destructive)]"
                      >
                        {watermarkError}
                      </span>
                    )}
                  </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </Card>

            <PostCopyCard
              postCopy={postCopy}
              disabled={isLocked}
              onChange={onChangePostCopy}
              onCopied={(msg) => onToast('info', msg)}
            />
          </section>
        </div>
      </main>

      <ExportBar
        status={exportStatus}
        detectedFormat={exportedResult?.format ?? codecInfo.format}
        aspectLabel={aspectBadgeText}
        progress={exportProgress}
        exportedFileName={exportedResult?.fileName ?? null}
        exportedSizeBytes={exportedResult?.sizeBytes ?? null}
        onExport={handleStartExport}
        onCancel={handleCancelExport}
        onDownload={handleDownload}
      />
    </>
  );
};
