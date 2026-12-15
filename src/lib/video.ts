import { APP_CONFIG } from '../config/app.config';
import { BRAND_PRESETS } from '../config/branding.config';
import { STRINGS } from '../content/strings.en';
import type {
  BrandId,
  CaptionLine,
  ExportFormat,
  FramingSettings,
  VideoAsset,
} from '../types';
import { createAudioProcessingChain } from './audio';
import { getActiveCaption } from './captions';
import { sanitizeFileName } from './format';

export interface SupportedCodecInfo {
  mimeType: string;
  format: ExportFormat;
  extension: 'mp4' | 'webm';
}

export function detectSupportedExportCodec(): SupportedCodecInfo {
  if (typeof MediaRecorder === 'undefined') {
    return {
      mimeType: APP_CONFIG.FALLBACK_WEBM_SIMPLE_MIME,
      format: 'WebM',
      extension: 'webm',
    };
  }

  const mp4Candidates = [
    APP_CONFIG.PREFERRED_MP4_MIME,
    APP_CONFIG.FALLBACK_MP4_MIME,
  ];
  for (const mime of mp4Candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, format: 'MP4', extension: 'mp4' };
    }
  }

  const webmCandidates = [
    APP_CONFIG.FALLBACK_WEBM_MIME,
    APP_CONFIG.FALLBACK_WEBM_SIMPLE_MIME,
  ];
  for (const mime of webmCandidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, format: 'WebM', extension: 'webm' };
    }
  }

  return {
    mimeType: APP_CONFIG.FALLBACK_WEBM_SIMPLE_MIME,
    format: 'WebM',
    extension: 'webm',
  };
}

export async function probeSampleVideoExists(): Promise<boolean> {
  try {
    const res = await fetch(APP_CONFIG.SAMPLE_VIDEO_PATH, { method: 'HEAD' });
    if (!res.ok) return false;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    return ct.startsWith('video/') || ct === 'application/octet-stream';
  } catch {
    return false;
  }
}

export function validateVideoFile(file: File): string | null {
  const nameLower = file.name.toLowerCase();
  const hasValidExt = APP_CONFIG.ACCEPTED_VIDEO_EXTENSIONS.some((ext) =>
    nameLower.endsWith(ext)
  );
  const hasValidMime = (APP_CONFIG.ACCEPTED_VIDEO_MIME_TYPES as readonly string[]).includes(
    file.type
  );

  if (!hasValidExt && !hasValidMime) {
    return STRINGS.upload.errors.invalidType;
  }

  if (file.size > APP_CONFIG.MAX_UPLOAD_SIZE_BYTES) {
    return STRINGS.upload.errors.tooLarge;
  }

  return null;
}

export function loadVideoAssetFromUrl(
  objectUrl: string,
  fileName: string,
  isSample: boolean
): Promise<VideoAsset> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
    };

    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;
      cleanup();

      if (durationSec <= 0 || width <= 0 || height <= 0) {
        reject(new Error(STRINGS.upload.errors.corrupt));
        return;
      }

      if (durationSec > APP_CONFIG.MAX_UPLOAD_DURATION_SEC) {
        reject(new Error(STRINGS.upload.errors.tooLong));
        return;
      }

      resolve({
        id: `clip-${Date.now()}`,
        fileName,
        objectUrl,
        durationSec: Math.floor(durationSec),
        width,
        height,
        isSample,
      });
    };

    video.onerror = () => {
      cleanup();
      reject(new Error(STRINGS.upload.errors.corrupt));
    };
  });
}

function wrapTextToLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function fitHookLines(
  ctx: CanvasRenderingContext2D,
  hookText: string,
  maxWidth: number
): { fontSize: number; lines: string[] } {
  const clean = hookText.trim().replace(/^["'“”]+|["'“”]+$/g, '');
  if (!clean) return { fontSize: APP_CONFIG.HOOK_MAX_FONT_PX, lines: [] };

  for (
    let size = APP_CONFIG.HOOK_MAX_FONT_PX;
    size >= APP_CONFIG.HOOK_MIN_FONT_PX;
    size -= 2
  ) {
    ctx.font = `700 ${size}px Inter, system-ui, sans-serif`;
    const lines = wrapTextToLines(ctx, clean, maxWidth);
    if (lines.length <= APP_CONFIG.HOOK_MAX_LINES) {
      return { fontSize: size, lines };
    }
  }

  ctx.font = `700 ${APP_CONFIG.HOOK_MIN_FONT_PX}px Inter, system-ui, sans-serif`;
  const fallbackLines = wrapTextToLines(ctx, clean, maxWidth).slice(
    0,
    APP_CONFIG.HOOK_MAX_LINES
  );
  return { fontSize: APP_CONFIG.HOOK_MIN_FONT_PX, lines: fallbackLines };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function readCanvasThemeColors(brand: BrandId) {
  const rootStyle = getComputedStyle(document.documentElement);
  const preset = BRAND_PRESETS[brand] ?? BRAND_PRESETS.none;

  const bgColor =
    rootStyle.getPropertyValue('--color-canvas-bg').trim() || '#0B0A10';
  const textColor =
    rootStyle.getPropertyValue('--color-canvas-text').trim() || '#FFFFFF';
  const outlineColor =
    rootStyle.getPropertyValue('--color-canvas-outline').trim() || '#000000';
  const scrimColor =
    rootStyle.getPropertyValue('--color-canvas-scrim').trim() || 'rgba(0,0,0,0.45)';
  const captionColor =
    rootStyle.getPropertyValue(preset.accentColorVar).trim() || '#C4B5FD';
  const hookTintColor = preset.hookTintVar
    ? rootStyle.getPropertyValue(preset.hookTintVar).trim()
    : '';
  const badgeBgColor =
    rootStyle.getPropertyValue(preset.badgeColorVar).trim() || '#7C3AED';
  const badgeFgColor =
    rootStyle.getPropertyValue(preset.onBadgeColorVar).trim() || '#FFFFFF';

  return {
    preset,
    bgColor,
    textColor,
    outlineColor,
    scrimColor,
    captionColor,
    hookTintColor,
    badgeBgColor,
    badgeFgColor,
  };
}

export interface DrawFrameOptions {
  video: HTMLVideoElement;
  framing: FramingSettings;
  hookText: string;
  captions: CaptionLine[];
  relativeSec: number;
  brand: BrandId;
  watermarkImg: HTMLImageElement | null;
}

export function drawVerticalFrame(
  ctx: CanvasRenderingContext2D,
  options: DrawFrameOptions
): void {
  const { video, framing, hookText, captions, relativeSec, brand, watermarkImg } =
    options;
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const theme = readCanvasThemeColors(brand);

  ctx.fillStyle = theme.bgColor;
  ctx.fillRect(0, 0, cw, ch);

  const vw = video.videoWidth || 1920;
  const vh = video.videoHeight || 1080;
  const baseWidth = cw;
  const baseHeight = (vh / vw) * baseWidth;
  const frameTop = (ch - baseHeight) / 2;

  if (video.readyState >= 2) {
    // 1. Background: video scaled to cover, blurred, darkened
    const coverScale = Math.max(cw / vw, ch / vh);
    const bgW = vw * coverScale;
    const bgH = vh * coverScale;
    const bgX = (cw - bgW) / 2;
    const bgY = (ch - bgH) / 2;

    ctx.save();
    ctx.filter = `blur(${APP_CONFIG.BACKGROUND_BLUR_PX}px)`;
    ctx.drawImage(video, bgX, bgY, bgW, bgH);
    ctx.restore();

    ctx.fillStyle = theme.scrimColor;
    ctx.fillRect(0, 0, cw, ch);

    // Optional brand preset tint behind the hook backdrop zone (not a card box)
    if (theme.hookTintColor) {
      const grad = ctx.createLinearGradient(0, 0, 0, frameTop);
      grad.addColorStop(0, theme.hookTintColor);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, frameTop);
    }

    // 2. Foreground: video fit to width, centered vertically, zoomed (1x-2x) & panned by cropOffset
    const zoom = Math.max(
      APP_CONFIG.ZOOM_MIN,
      Math.min(APP_CONFIG.ZOOM_MAX, framing.zoom)
    );
    const fgW = baseWidth * zoom;
    const fgH = baseHeight * zoom;

    const maxPanX = Math.max(0, (fgW - cw) / 2);
    const normalizedOffset = framing.cropOffset / APP_CONFIG.CROP_OFFSET_MAX;
    const panShift =
      maxPanX > 0 ? -normalizedOffset * maxPanX : -normalizedOffset * (cw * 0.15);

    const fgX = (cw - fgW) / 2 + panShift;
    const fgY = (ch - fgH) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, frameTop, cw, baseHeight);
    ctx.clip();
    ctx.drawImage(video, fgX, fgY, fgW, fgH);
    ctx.restore();
  }

  // 3. Top Hook text: plain bold outlined text, max 2 lines, auto-shrinking to fit (no box, no quotes)
  if (hookText.trim()) {
    const maxTextWidth = cw - APP_CONFIG.HOOK_HORIZONTAL_PADDING_PX * 2;
    const { fontSize, lines } = fitHookLines(ctx, hookText, maxTextWidth);
    if (lines.length > 0) {
      ctx.save();
      ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = APP_CONFIG.HOOK_STROKE_WIDTH_PX;
      ctx.strokeStyle = theme.outlineColor;
      ctx.fillStyle = theme.textColor;
      ctx.shadowColor = theme.outlineColor;
      ctx.shadowBlur = 12;

      const lineHeight = fontSize * 1.22;
      lines.forEach((line, idx) => {
        const y = APP_CONFIG.HOOK_TOP_PADDING_PX + idx * lineHeight;
        ctx.strokeText(line, cw / 2, y);
        ctx.fillText(line, cw / 2, y);
      });
      ctx.restore();
    }
  }

  // 4. Active Caption text: plain bold outlined text in preset accent colour (no box, no quotes)
  const activeCaption = getActiveCaption(captions, relativeSec);
  const cleanCaption = activeCaption?.text
    .trim()
    .replace(/^["'“”]+|["'“”]+$/g, '');
  if (cleanCaption) {
    ctx.save();
    const captionFont = APP_CONFIG.CAPTION_FONT_PX;
    ctx.font = `700 ${captionFont}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = APP_CONFIG.CAPTION_STROKE_WIDTH_PX;
    ctx.strokeStyle = theme.outlineColor;
    ctx.fillStyle = theme.captionColor;
    ctx.shadowColor = theme.outlineColor;
    ctx.shadowBlur = 14;

    const maxCapWidth = cw - APP_CONFIG.CAPTION_HORIZONTAL_PADDING_PX * 2;
    const capLines = wrapTextToLines(ctx, cleanCaption, maxCapWidth).slice(0, 3);
    const capLineHeight = captionFont * 1.25;
    const totalCapHeight = capLines.length * capLineHeight;
    const startY = Math.min(
      ch - APP_CONFIG.CAPTION_BOTTOM_OFFSET_PX,
      ch - totalCapHeight - 240
    );

    capLines.forEach((line, idx) => {
      const y = startY + idx * capLineHeight;
      ctx.strokeText(line, cw / 2, y);
      ctx.fillText(line, cw / 2, y);
    });
    ctx.restore();
  }

  // 5. Bottom-right watermark: custom PNG upload takes precedence, else active preset corner badge
  if (watermarkImg && watermarkImg.complete && watermarkImg.naturalWidth > 0) {
    const maxWmW = cw * APP_CONFIG.WATERMARK_MAX_WIDTH_RATIO;
    const scale = Math.min(1, maxWmW / watermarkImg.naturalWidth);
    const wmW = watermarkImg.naturalWidth * scale;
    const wmH = watermarkImg.naturalHeight * scale;
    const wmX = cw - wmW - APP_CONFIG.WATERMARK_MARGIN_PX;
    const wmY = ch - wmH - APP_CONFIG.WATERMARK_MARGIN_PX;
    ctx.save();
    ctx.drawImage(watermarkImg, wmX, wmY, wmW, wmH);
    ctx.restore();
  } else if (theme.preset.watermarkText) {
    ctx.save();
    ctx.font = `700 30px Inter, system-ui, sans-serif`;
    const label = theme.preset.watermarkText;
    const textWidth = ctx.measureText(label).width;
    const padX = 28;
    const badgeW = textWidth + padX * 2;
    const badgeH = 58;
    const badgeX = cw - badgeW - APP_CONFIG.WATERMARK_MARGIN_PX;
    const badgeY = ch - badgeH - APP_CONFIG.WATERMARK_MARGIN_PX;

    ctx.fillStyle = theme.badgeBgColor;
    drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 12);
    ctx.fill();

    ctx.fillStyle = theme.badgeFgColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);
    ctx.restore();
  }
}

export function drawBrandEndCard(
  ctx: CanvasRenderingContext2D,
  brand: BrandId,
  watermarkImg: HTMLImageElement | null
): void {
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const theme = readCanvasThemeColors(brand);

  ctx.fillStyle = theme.bgColor;
  ctx.fillRect(0, 0, cw, ch);

  if (theme.hookTintColor) {
    const radial = ctx.createRadialGradient(
      cw / 2,
      ch / 2 - 80,
      40,
      cw / 2,
      ch / 2 - 80,
      cw * 0.72
    );
    radial.addColorStop(0, theme.hookTintColor);
    radial.addColorStop(1, 'transparent');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, cw, ch);
  }

  let cursorY = ch / 2 - 180;

  if (watermarkImg && watermarkImg.complete && watermarkImg.naturalWidth > 0) {
    const maxLogoW = cw * 0.36;
    const scale = Math.min(1, maxLogoW / watermarkImg.naturalWidth);
    const logoW = watermarkImg.naturalWidth * scale;
    const logoH = watermarkImg.naturalHeight * scale;
    ctx.drawImage(watermarkImg, (cw - logoW) / 2, cursorY, logoW, logoH);
    cursorY += logoH + 56;
  } else {
    // Minimal station emblem ring + bars
    ctx.save();
    ctx.strokeStyle = theme.captionColor;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cw / 2, cursorY + 64, 64, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = theme.badgeBgColor;
    const barHeights = [36, 68, 52, 76, 40];
    barHeights.forEach((bh, i) => {
      const bx = cw / 2 - 36 + i * 16;
      const by = cursorY + 64 - bh / 2;
      drawRoundedRectPath(ctx, bx, by, 8, bh, 4);
      ctx.fill();
    });
    ctx.restore();
    cursorY += 180;
  }

  // Station name
  ctx.save();
  ctx.font = `700 72px Inter, system-ui, sans-serif`;
  ctx.fillStyle = theme.textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(theme.preset.name, cw / 2, cursorY);
  cursorY += 116;

  // "Listen now" CTA pill
  const ctaText = theme.preset.endCardCta || 'Listen now';
  ctx.font = `600 38px Inter, system-ui, sans-serif`;
  const ctaW = ctx.measureText(ctaText).width + 88;
  const ctaH = 78;
  const ctaX = (cw - ctaW) / 2;

  ctx.fillStyle = theme.badgeBgColor;
  drawRoundedRectPath(ctx, ctaX, cursorY, ctaW, ctaH, 999);
  ctx.fill();

  ctx.fillStyle = theme.badgeFgColor;
  ctx.textBaseline = 'middle';
  ctx.fillText(ctaText, cw / 2, cursorY + ctaH / 2 + 1);
  ctx.restore();
}

export interface ExportVideoOptions {
  asset: VideoAsset;
  framing: FramingSettings;
  hookText: string;
  captions: CaptionLine[];
  brand: BrandId;
  watermarkImg: HTMLImageElement | null;
  onProgress: (percent: number) => void;
  signal: AbortSignal;
}

export interface ExportVideoResult {
  blobUrl: string;
  sizeBytes: number;
  format: ExportFormat;
  fileName: string;
  thumbnailUrl: string;
  durationSec: number;
}

export async function exportVerticalVideo(
  options: ExportVideoOptions
): Promise<ExportVideoResult> {
  const {
    asset,
    framing,
    hookText,
    captions,
    brand,
    watermarkImg,
    onProgress,
    signal,
  } = options;
  const codec = detectSupportedExportCodec();
  const hasEndCard = brand !== 'none';
  const endCardSec = hasEndCard ? APP_CONFIG.END_CARD_DURATION_SEC : 0;

  const canvas = document.createElement('canvas');
  canvas.width = APP_CONFIG.CANVAS_WIDTH;
  canvas.height = APP_CONFIG.CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas rendering is unavailable.');
  }

  const video = document.createElement('video');
  video.src = asset.objectUrl;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';
  video.muted = false;

  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () =>
      reject(new Error('Failed to load source video for export.'));
  });

  const trimStart = Math.max(0, framing.trimStartSec);
  const trimEnd = Math.min(asset.durationSec, framing.trimEndSec);
  const clipDurationSec = Math.max(
    APP_CONFIG.MIN_TRIM_DURATION_SEC,
    trimEnd - trimStart
  );
  const totalDurationSec = clipDurationSec + endCardSec;

  video.currentTime = trimStart;
  await new Promise<void>((resolve) => {
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked);
  });

  drawVerticalFrame(ctx, {
    video,
    framing,
    hookText,
    captions,
    relativeSec: 0,
    brand,
    watermarkImg,
  });
  const thumbnailUrl = canvas.toDataURL('image/jpeg', 0.8);

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  let audioCtx: AudioContext | null = null;
  let audioDest: MediaStreamAudioDestinationNode | null = null;

  if (AudioCtx) {
    audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }
    const sourceNode = audioCtx.createMediaElementSource(video);
    audioDest = audioCtx.createMediaStreamDestination();
    createAudioProcessingChain(
      audioCtx,
      sourceNode,
      audioDest,
      framing.audioBoostDb
    );
  }

  const canvasStream = canvas.captureStream(APP_CONFIG.EXPORT_FPS);
  const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
  if (audioDest) {
    combinedTracks.push(...audioDest.stream.getAudioTracks());
  }
  const combinedStream = new MediaStream(combinedTracks);

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: codec.mimeType,
    videoBitsPerSecond: APP_CONFIG.VIDEO_BITRATE_BPS,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<ExportVideoResult>((resolve, reject) => {
    let rafId = 0;
    let finished = false;
    let endCardStartMs: number | null = null;

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      video.pause();
      video.removeAttribute('src');
      video.load();
      combinedTracks.forEach((t) => t.stop());
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
    };

    const handleAbort = () => {
      if (finished) return;
      finished = true;
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      cleanup();
      reject(new DOMException('Export cancelled', 'AbortError'));
    };

    if (signal.aborted) {
      handleAbort();
      return;
    }
    signal.addEventListener('abort', handleAbort, { once: true });

    recorder.onstop = () => {
      signal.removeEventListener('abort', handleAbort);
      cleanup();
      if (finished) return;
      finished = true;
      const blob = new Blob(chunks, { type: codec.mimeType });
      const blobUrl = URL.createObjectURL(blob);
      const baseName = sanitizeFileName(hookText || asset.fileName);
      resolve({
        blobUrl,
        sizeBytes: blob.size,
        format: codec.format,
        fileName: `${baseName}.${codec.extension}`,
        thumbnailUrl,
        durationSec: Math.round(totalDurationSec),
      });
    };

    recorder.onerror = () => {
      signal.removeEventListener('abort', handleAbort);
      cleanup();
      if (finished) return;
      finished = true;
      reject(new Error('MediaRecorder encountered an encoding error.'));
    };

    recorder.start(200);
    video.play().catch((err) => {
      if (recorder.state !== 'inactive') recorder.stop();
      reject(
        err instanceof Error ? err : new Error('Could not play source video.')
      );
    });

    const renderTick = (nowMs: number) => {
      if (finished) return;

      if (endCardStartMs !== null) {
        drawBrandEndCard(ctx, brand, watermarkImg);
        const endElapsedSec = (nowMs - endCardStartMs) / 1000;
        const overallElapsed = clipDurationSec + endElapsedSec;
        const pct = Math.min(99, Math.round((overallElapsed / totalDurationSec) * 100));
        onProgress(pct);

        if (endElapsedSec >= endCardSec) {
          onProgress(100);
          if (recorder.state !== 'inactive') {
            recorder.stop();
          }
          return;
        }
        rafId = requestAnimationFrame(renderTick);
        return;
      }

      const relativeSec = Math.max(0, video.currentTime - trimStart);
      drawVerticalFrame(ctx, {
        video,
        framing,
        hookText,
        captions,
        relativeSec,
        brand,
        watermarkImg,
      });

      const pct = Math.min(99, Math.round((relativeSec / totalDurationSec) * 100));
      onProgress(pct);

      if (video.currentTime >= trimEnd || video.ended) {
        if (hasEndCard) {
          video.pause();
          endCardStartMs = nowMs;
          drawBrandEndCard(ctx, brand, watermarkImg);
          rafId = requestAnimationFrame(renderTick);
          return;
        }
        onProgress(100);
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      rafId = requestAnimationFrame(renderTick);
    };

    rafId = requestAnimationFrame(renderTick);
  });
}
