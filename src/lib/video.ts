import { APP_CONFIG, ASPECT_PRESETS } from '../config/app.config';
import { BRAND_PRESETS } from '../config/branding.config';
import { CAPTION_STYLES } from '../config/captionStyles.config';
import { HOOK_ANIMATIONS, MOTION_PRESETS } from '../config/motionPresets.config';
import { STRINGS } from '../content/strings.en';
import type {
  AspectRatioId,
  BrandId,
  CaptionLine,
  CaptionStyleId,
  ExportFormat,
  FramingSettings,
  HookAnimationId,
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

interface PositionedWord {
  word: string;
  wordIndex: number;
}

function wrapWordsToLines(
  ctx: CanvasRenderingContext2D,
  words: string[],
  maxWidth: number
): PositionedWord[][] {
  if (words.length === 0) return [];
  const lines: PositionedWord[][] = [];
  let currentLine: PositionedWord[] = [];
  let currentText = '';

  words.forEach((word, wordIndex) => {
    const candidate = currentText ? `${currentText} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || currentLine.length === 0) {
      currentLine.push({ word, wordIndex });
      currentText = candidate;
    } else {
      lines.push(currentLine);
      currentLine = [{ word, wordIndex }];
      currentText = word;
    }
  });
  if (currentLine.length > 0) {
    lines.push(currentLine);
  }
  return lines;
}

function fitHookLines(
  ctx: CanvasRenderingContext2D,
  hookText: string,
  maxWidth: number,
  maxFontPx: number,
  minFontPx: number
): { fontSize: number; lines: string[] } {
  const clean = hookText.trim().replace(/^["'“”]+|["'“”]+$/g, '');
  if (!clean) return { fontSize: maxFontPx, lines: [] };

  for (let size = maxFontPx; size >= minFontPx; size -= 2) {
    ctx.font = `700 ${size}px Inter, system-ui, sans-serif`;
    const lines = wrapTextToLines(ctx, clean, maxWidth);
    if (lines.length <= APP_CONFIG.HOOK_MAX_LINES) {
      return { fontSize: size, lines };
    }
  }

  ctx.font = `700 ${minFontPx}px Inter, system-ui, sans-serif`;
  const fallbackLines = wrapTextToLines(ctx, clean, maxWidth).slice(
    0,
    APP_CONFIG.HOOK_MAX_LINES
  );
  return { fontSize: minFontPx, lines: fallbackLines };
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
  const boxColor =
    rootStyle.getPropertyValue('--color-canvas-box').trim() || 'rgba(11,10,16,0.68)';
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
    boxColor,
    captionColor,
    hookTintColor,
    badgeBgColor,
    badgeFgColor,
  };
}

function prefersReducedMotionUi(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export interface DrawFrameOptions {
  video: HTMLVideoElement;
  framing: FramingSettings;
  hookText: string;
  hookAnimation?: HookAnimationId;
  captions: CaptionLine[];
  captionStyle?: CaptionStyleId;
  showProgressBar?: boolean;
  relativeSec: number;
  brand: BrandId;
  watermarkImg: HTMLImageElement | null;
  isExport?: boolean;
}

export function drawVerticalFrame(
  ctx: CanvasRenderingContext2D,
  options: DrawFrameOptions
): void {
  const {
    video,
    framing,
    hookText,
    hookAnimation = APP_CONFIG.DEFAULT_HOOK_ANIMATION,
    captions,
    captionStyle = APP_CONFIG.DEFAULT_CAPTION_STYLE,
    showProgressBar = APP_CONFIG.DEFAULT_SHOW_PROGRESS_BAR,
    relativeSec,
    brand,
    watermarkImg,
    isExport = false,
  } = options;
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  const hScale = ch / APP_CONFIG.CANVAS_HEIGHT;
  const fontScale = 0.78 + 0.22 * hScale;
  const theme = readCanvasThemeColors(brand);

  const clipDurationSec = Math.max(
    APP_CONFIG.MIN_TRIM_DURATION_SEC,
    framing.trimEndSec - framing.trimStartSec
  );
  const clipProgress = Math.max(0, Math.min(1, relativeSec / clipDurationSec));

  ctx.fillStyle = theme.bgColor;
  ctx.fillRect(0, 0, cw, ch);

  const vw = video.videoWidth || 1920;
  const vh = video.videoHeight || 1080;
  const baseWidth = cw;
  const baseHeight = (vh / vw) * baseWidth;
  const frameTop = Math.max(0, (ch - baseHeight) / 2);

  const barHeight = showProgressBar
    ? Math.max(6, Math.round(cw * APP_CONFIG.PROGRESS_BAR_HEIGHT_RATIO))
    : 0;

  if (video.readyState >= 2) {
    // 1. Background: video scaled to cover, adjustable blur & darkness/translucency
    const blurPx = Math.max(
      APP_CONFIG.BACKGROUND_BLUR_MIN_PX,
      Math.min(
        APP_CONFIG.BACKGROUND_BLUR_MAX_PX,
        framing.backgroundBlur ?? APP_CONFIG.BACKGROUND_BLUR_PX
      )
    );
    const dimPct = Math.max(
      APP_CONFIG.BACKGROUND_DIM_MIN,
      Math.min(
        APP_CONFIG.BACKGROUND_DIM_MAX,
        framing.backgroundDim ?? APP_CONFIG.BACKGROUND_DIM_DEFAULT
      )
    );

    const coverScale = Math.max(cw / vw, ch / vh);
    const bleed = blurPx * 2;
    const bgW = vw * coverScale + bleed * 2;
    const bgH = vh * coverScale + bleed * 2;
    const bgX = (cw - bgW) / 2;
    const bgY = (ch - bgH) / 2;

    ctx.save();
    ctx.filter = blurPx > 0 ? `blur(${blurPx}px)` : 'none';
    ctx.drawImage(video, bgX, bgY, bgW, bgH);
    ctx.restore();

    if (dimPct > 0) {
      ctx.fillStyle = `rgba(0, 0, 0, ${(dimPct / 100).toFixed(2)})`;
      ctx.fillRect(0, 0, cw, ch);
    }

    // Optional brand preset tint behind the hook backdrop zone
    if (theme.hookTintColor) {
      const tintBottom = Math.max(Math.round(ch * 0.26), frameTop);
      const grad = ctx.createLinearGradient(0, 0, 0, tintBottom);
      grad.addColorStop(0, theme.hookTintColor);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cw, tintBottom);
    }

    // 2. Foreground: video fit to width, centered vertically, zoomed & panned + motion preset
    const motionSpec = MOTION_PRESETS[framing.motionPreset] ?? MOTION_PRESETS.none;
    const baseZoom = Math.max(
      APP_CONFIG.ZOOM_MIN,
      Math.min(APP_CONFIG.ZOOM_MAX, framing.zoom)
    );

    let effectiveZoom = baseZoom;
    if (motionSpec.id === 'slow-push') {
      effectiveZoom = baseZoom * (1 + motionSpec.zoomDelta * clipProgress);
    } else if (motionSpec.id === 'punch-in') {
      const punchT = Math.max(
        0,
        Math.min(1, relativeSec / Math.max(0.05, motionSpec.punchDurationSec))
      );
      effectiveZoom = baseZoom * (1 + motionSpec.zoomDelta * easeOutCubic(punchT));
    } else if (motionSpec.id === 'drift') {
      effectiveZoom = Math.max(baseZoom, motionSpec.minZoom);
    }

    const fgW = baseWidth * effectiveZoom;
    const fgH = baseHeight * effectiveZoom;
    const maxPanX = Math.max(0, (fgW - cw) / 2);
    const normalizedOffset = framing.cropOffset / APP_CONFIG.CROP_OFFSET_MAX;
    const userPanShift =
      maxPanX > 0 ? -normalizedOffset * maxPanX : -normalizedOffset * (cw * 0.15);

    let fgX = (cw - fgW) / 2 + userPanShift;
    if (motionSpec.id === 'drift' && maxPanX > 0) {
      const driftShift = (clipProgress * 2 - 1) * maxPanX * 0.85;
      fgX = Math.max(cw - fgW, Math.min(0, (cw - fgW) / 2 + userPanShift * 0.5 + driftShift));
    }
    const fgY = (ch - fgH) / 2;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, frameTop, cw, Math.min(ch, baseHeight));
    ctx.clip();
    ctx.drawImage(video, fgX, fgY, fgW, fgH);
    ctx.restore();
  }

  const shouldAnimateMotion = isExport || !prefersReducedMotionUi();

  // 3. Top Hook text: plain bold outlined text, max 2 lines, auto-shrinking + intro animation
  if (hookText.trim()) {
    const maxTextWidth = cw - APP_CONFIG.HOOK_HORIZONTAL_PADDING_PX * 2;
    const maxHookFont = Math.round(APP_CONFIG.HOOK_MAX_FONT_PX * fontScale);
    const minHookFont = Math.round(APP_CONFIG.HOOK_MIN_FONT_PX * fontScale);
    const { fontSize, lines } = fitHookLines(
      ctx,
      hookText,
      maxTextWidth,
      maxHookFont,
      minHookFont
    );
    if (lines.length > 0) {
      const hookAnim = HOOK_ANIMATIONS[hookAnimation] ?? HOOK_ANIMATIONS.none;
      let animAlpha = 1;
      let animOffsetY = 0;
      let animScale = 1;

      if (shouldAnimateMotion && hookAnim.id !== 'none' && hookAnim.durationSec > 0) {
        const t = Math.max(0, Math.min(1, relativeSec / hookAnim.durationSec));
        if (hookAnim.id === 'slide-down') {
          const eased = easeOutCubic(t);
          animOffsetY = -(1 - eased) * (hookAnim.slideOffsetPx * hScale);
          animAlpha = 0.15 + 0.85 * eased;
        } else if (hookAnim.id === 'pop') {
          const eased = easeOutBack(t);
          animScale =
            hookAnim.popStartScale + (1 - hookAnim.popStartScale) * eased;
          animAlpha = Math.min(1, 0.15 + t * 1.8);
        }
      }

      const hookTop = Math.round(ch * 0.075);
      const lineHeight = fontSize * 1.22;
      const hookCenterY = hookTop + (lines.length * lineHeight) / 2;

      ctx.save();
      ctx.globalAlpha = animAlpha;
      if (animScale !== 1 || animOffsetY !== 0) {
        ctx.translate(cw / 2, hookCenterY + animOffsetY);
        ctx.scale(animScale, animScale);
        ctx.translate(-cw / 2, -hookCenterY);
      }

      ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = Math.max(4, Math.round(APP_CONFIG.HOOK_STROKE_WIDTH_PX * fontScale));
      ctx.strokeStyle = theme.outlineColor;
      ctx.fillStyle = theme.textColor;
      ctx.shadowColor = theme.outlineColor;
      ctx.shadowBlur = 12;

      lines.forEach((line, idx) => {
        const y = hookTop + idx * lineHeight;
        ctx.strokeText(line, cw / 2, y);
        ctx.fillText(line, cw / 2, y);
      });
      ctx.restore();
    }
  }

  // 4. Active Caption text with style preset + word pop animation
  const activeCaption = getActiveCaption(captions, relativeSec);
  const cleanCaption = activeCaption?.text
    .trim()
    .replace(/^["'“”]+|["'“”]+$/g, '');
  if (activeCaption && cleanCaption) {
    const styleSpec = CAPTION_STYLES[captionStyle] ?? CAPTION_STYLES['bold-pop'];
    const captionFont = Math.round(
      APP_CONFIG.CAPTION_FONT_PX * fontScale * styleSpec.fontScale
    );

    ctx.save();
    ctx.font = `${styleSpec.fontWeight} ${captionFont}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    const words = cleanCaption.split(/\s+/).filter(Boolean);
    const maxCapWidth = cw - APP_CONFIG.CAPTION_HORIZONTAL_PADDING_PX * 2;
    const capLines = wrapWordsToLines(ctx, words, maxCapWidth).slice(0, 3);
    const capLineHeight = captionFont * 1.28;
    const totalCapHeight = capLines.length * capLineHeight;

    const bottomMargin = Math.round(ch * 0.14) + barHeight;
    const startY = Math.max(
      Math.round(ch * 0.52),
      ch - totalCapHeight - bottomMargin
    );

    const lineDuration = Math.max(0.1, activeCaption.endSec - activeCaption.startSec);
    const wordDuration = lineDuration / Math.max(1, words.length);
    const activeWordIndex = Math.min(
      words.length - 1,
      Math.max(0, Math.floor((relativeSec - activeCaption.startSec) / wordDuration))
    );

    const spaceWidth = ctx.measureText(' ').width;

    // Optional rounded semi-transparent box behind all lines for "Boxed" preset
    if (styleSpec.hasBox) {
      let maxLineWidth = 0;
      capLines.forEach((lineWords) => {
        const lineStr = lineWords.map((w) => w.word).join(' ');
        maxLineWidth = Math.max(maxLineWidth, ctx.measureText(lineStr).width);
      });
      const padX = Math.round(captionFont * 0.6);
      const padY = Math.round(captionFont * 0.35);
      const boxW = Math.min(cw - 48, maxLineWidth + padX * 2);
      const boxH = totalCapHeight + padY * 2;
      const boxX = (cw - boxW) / 2;
      const boxY = startY - padY;

      ctx.save();
      ctx.fillStyle = theme.boxColor;
      drawRoundedRectPath(
        ctx,
        boxX,
        boxY,
        boxW,
        boxH,
        Math.round(styleSpec.boxCornerRadius * fontScale)
      );
      ctx.fill();
      ctx.restore();
    }

    capLines.forEach((lineWords, lineIdx) => {
      const wordWidths = lineWords.map((item) => ctx.measureText(item.word).width);
      const totalLineW =
        wordWidths.reduce((acc, w) => acc + w, 0) +
        spaceWidth * Math.max(0, lineWords.length - 1);
      let cursorX = (cw - totalLineW) / 2;
      const centerY = startY + lineIdx * capLineHeight + capLineHeight / 2;

      lineWords.forEach((item, wIdx) => {
        const wordW = wordWidths[wIdx];
        const wordCenterX = cursorX + wordW / 2;

        let wordScale = 1;
        if (shouldAnimateMotion) {
          const popDur = APP_CONFIG.CAPTION_WORD_POP_DURATION_SEC;
          let wordElapsed = -1;
          if (styleSpec.karaokeHighlight) {
            wordElapsed =
              relativeSec - (activeCaption.startSec + item.wordIndex * wordDuration);
          } else {
            const stagger = Math.min(0.035, wordDuration * 0.3);
            wordElapsed =
              relativeSec - (activeCaption.startSec + item.wordIndex * stagger);
          }
          if (wordElapsed > 0 && wordElapsed < popDur) {
            const t = Math.max(0, Math.min(1, wordElapsed / popDur));
            const peak = APP_CONFIG.CAPTION_WORD_POP_PEAK_SCALE;
            wordScale = 1 + (peak - 1) * Math.sin(Math.PI * t);
          }
        }

        const fillColor = styleSpec.karaokeHighlight
          ? item.wordIndex === activeWordIndex
            ? theme.captionColor
            : theme.textColor
          : styleSpec.id === 'minimal' || styleSpec.id === 'boxed'
            ? theme.textColor
            : theme.captionColor;

        ctx.save();
        ctx.translate(wordCenterX, centerY);
        ctx.scale(wordScale, wordScale);
        ctx.translate(-wordW / 2, 0);

        ctx.shadowColor = theme.outlineColor;
        ctx.shadowBlur = styleSpec.shadowBlur;

        if (styleSpec.hasOutline) {
          ctx.lineWidth = Math.max(
            4,
            Math.round(APP_CONFIG.CAPTION_STROKE_WIDTH_PX * fontScale)
          );
          ctx.strokeStyle = theme.outlineColor;
          ctx.strokeText(item.word, 0, 0);
        }

        ctx.fillStyle = fillColor;
        ctx.fillText(item.word, 0, 0);
        ctx.restore();

        cursorX += wordW + spaceWidth;
      });
    });

    ctx.restore();
  }

  // 5. Bottom-right watermark: custom PNG upload takes precedence, else active preset corner badge
  const wmMargin = Math.round(APP_CONFIG.WATERMARK_MARGIN_PX * (0.75 + 0.25 * hScale));
  const wmBottomGap = wmMargin + barHeight;

  if (watermarkImg && watermarkImg.complete && watermarkImg.naturalWidth > 0) {
    const maxWmW = cw * APP_CONFIG.WATERMARK_MAX_WIDTH_RATIO;
    const scale = Math.min(1, maxWmW / watermarkImg.naturalWidth);
    const wmW = watermarkImg.naturalWidth * scale;
    const wmH = watermarkImg.naturalHeight * scale;
    const wmX = cw - wmW - wmMargin;
    const wmY = ch - wmH - wmBottomGap;
    ctx.save();
    ctx.drawImage(watermarkImg, wmX, wmY, wmW, wmH);
    ctx.restore();
  } else if (theme.preset.watermarkText) {
    ctx.save();
    const badgeFont = Math.round(30 * fontScale);
    ctx.font = `700 ${badgeFont}px Inter, system-ui, sans-serif`;
    const label = theme.preset.watermarkText;
    const textWidth = ctx.measureText(label).width;
    const padX = Math.round(28 * fontScale);
    const badgeW = textWidth + padX * 2;
    const badgeH = Math.round(58 * fontScale);
    const badgeX = cw - badgeW - wmMargin;
    const badgeY = ch - badgeH - wmBottomGap;

    ctx.fillStyle = theme.badgeBgColor;
    drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 12);
    ctx.fill();

    ctx.fillStyle = theme.badgeFgColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, badgeX + badgeW / 2, badgeY + badgeH / 2 + 1);
    ctx.restore();
  }

  // 6. Optional bottom progress bar overlay in brand accent colour
  if (showProgressBar && barHeight > 0) {
    ctx.save();
    ctx.fillStyle = theme.scrimColor;
    ctx.fillRect(0, ch - barHeight, cw, barHeight);
    ctx.fillStyle = theme.captionColor;
    ctx.fillRect(0, ch - barHeight, cw * clipProgress, barHeight);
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
  const hScale = ch / APP_CONFIG.CANVAS_HEIGHT;
  const scale = 0.72 + 0.28 * hScale;
  const theme = readCanvasThemeColors(brand);

  ctx.fillStyle = theme.bgColor;
  ctx.fillRect(0, 0, cw, ch);

  if (theme.hookTintColor) {
    const radial = ctx.createRadialGradient(
      cw / 2,
      ch / 2 - Math.round(80 * scale),
      40,
      cw / 2,
      ch / 2 - Math.round(80 * scale),
      cw * 0.72
    );
    radial.addColorStop(0, theme.hookTintColor);
    radial.addColorStop(1, 'transparent');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, cw, ch);
  }

  let cursorY = ch / 2 - Math.round(180 * scale);

  if (watermarkImg && watermarkImg.complete && watermarkImg.naturalWidth > 0) {
    const maxLogoW = cw * 0.34;
    const logoScale = Math.min(1, maxLogoW / watermarkImg.naturalWidth);
    const logoW = watermarkImg.naturalWidth * logoScale;
    const logoH = watermarkImg.naturalHeight * logoScale;
    ctx.drawImage(watermarkImg, (cw - logoW) / 2, cursorY, logoW, logoH);
    cursorY += logoH + Math.round(52 * scale);
  } else {
    const radius = Math.round(64 * scale);
    ctx.save();
    ctx.strokeStyle = theme.captionColor;
    ctx.lineWidth = Math.max(5, Math.round(8 * scale));
    ctx.beginPath();
    ctx.arc(cw / 2, cursorY + radius, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = theme.badgeBgColor;
    const barHeights = [36, 68, 52, 76, 40];
    barHeights.forEach((bh, i) => {
      const scaledBh = Math.round(bh * scale);
      const bx = cw / 2 - Math.round(36 * scale) + i * Math.round(16 * scale);
      const by = cursorY + radius - scaledBh / 2;
      drawRoundedRectPath(ctx, bx, by, Math.max(5, Math.round(8 * scale)), scaledBh, 4);
      ctx.fill();
    });
    ctx.restore();
    cursorY += Math.round(180 * scale);
  }

  ctx.save();
  ctx.font = `700 ${Math.round(72 * scale)}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = theme.textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(theme.preset.name, cw / 2, cursorY);
  cursorY += Math.round(116 * scale);

  const ctaText = theme.preset.endCardCta || 'Listen now';
  ctx.font = `600 ${Math.round(38 * scale)}px Inter, system-ui, sans-serif`;
  const ctaW = ctx.measureText(ctaText).width + Math.round(88 * scale);
  const ctaH = Math.round(78 * scale);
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
  hookAnimation: HookAnimationId;
  captions: CaptionLine[];
  captionStyle: CaptionStyleId;
  showProgressBar: boolean;
  aspectRatio: AspectRatioId;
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
    hookAnimation,
    captions,
    captionStyle,
    showProgressBar,
    aspectRatio,
    brand,
    watermarkImg,
    onProgress,
    signal,
  } = options;
  const codec = detectSupportedExportCodec();
  const aspectSpec = ASPECT_PRESETS[aspectRatio] ?? ASPECT_PRESETS['9:16'];
  const hasEndCard = brand !== 'none';
  const endCardSec = hasEndCard ? APP_CONFIG.END_CARD_DURATION_SEC : 0;

  const canvas = document.createElement('canvas');
  canvas.width = aspectSpec.width;
  canvas.height = aspectSpec.height;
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
    hookAnimation,
    captions,
    captionStyle,
    showProgressBar,
    relativeSec: 0,
    brand,
    watermarkImg,
    isExport: true,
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
        hookAnimation,
        captions,
        captionStyle,
        showProgressBar,
        relativeSec,
        brand,
        watermarkImg,
        isExport: true,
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
