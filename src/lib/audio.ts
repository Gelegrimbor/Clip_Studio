import { APP_CONFIG } from '../config/app.config';
import { API_ROUTES } from '../config/routes';
import { STRINGS } from '../content/strings.en';
import type { CaptionLine, HighlightSuggestion, PostCopy } from '../types';

export interface AudioChain {
  gainNode: GainNode;
  compressorNode: DynamicsCompressorNode;
}

export interface AnalyzeAudioResult {
  highlights: HighlightSuggestion[];
  captions: CaptionLine[];
  postCopy: PostCopy | null;
}

export function dbToLinearGain(db: number): number {
  return Math.pow(10, db / 20);
}

export function createAudioProcessingChain(
  audioCtx: AudioContext,
  sourceNode: AudioNode,
  destinationNode: AudioNode,
  initialGainDb: number
): AudioChain {
  const gainNode = audioCtx.createGain();
  gainNode.gain.value = dbToLinearGain(initialGainDb);

  const compressorNode = audioCtx.createDynamicsCompressor();
  compressorNode.threshold.value = APP_CONFIG.COMPRESSOR_THRESHOLD_DB;
  compressorNode.knee.value = APP_CONFIG.COMPRESSOR_KNEE_DB;
  compressorNode.ratio.value = APP_CONFIG.COMPRESSOR_RATIO;
  compressorNode.attack.value = APP_CONFIG.COMPRESSOR_ATTACK_SEC;
  compressorNode.release.value = APP_CONFIG.COMPRESSOR_RELEASE_SEC;

  sourceNode.connect(gainNode);
  gainNode.connect(compressorNode);
  compressorNode.connect(destinationNode);

  return { gainNode, compressorNode };
}

/**
 * Encodes Float32 PCM samples into a mono 16-bit WAV ArrayBuffer.
 */
export function encodeMonoWav(
  samples: Float32Array,
  sampleRate: number = APP_CONFIG.WAV_SAMPLE_RATE_HZ
): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, APP_CONFIG.WAV_CHANNELS, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return buffer;
}

/**
 * Decodes local video/audio URL in-browser and resamples to a mono 16kHz WAV buffer.
 */
export async function extractMono16kWav(objectUrl: string): Promise<ArrayBuffer> {
  const response = await fetch(objectUrl);
  if (!response.ok) {
    throw new Error(STRINGS.highlights.errors.noAudioTrack);
  }
  const sourceBytes = await response.arrayBuffer();

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error(STRINGS.highlights.errors.noAudioTrack);
  }

  const audioCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await audioCtx.decodeAudioData(sourceBytes.slice(0));
  } catch {
    throw new Error(STRINGS.highlights.errors.noAudioTrack);
  } finally {
    await audioCtx.close().catch(() => {});
  }

  const targetRate = APP_CONFIG.WAV_SAMPLE_RATE_HZ;
  const targetSamples = Math.max(1, Math.ceil(decoded.duration * targetRate));
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  if (!OfflineCtx) {
    const monoFallback = decoded.getChannelData(0);
    return encodeMonoWav(monoFallback, decoded.sampleRate);
  }

  const offlineCtx = new OfflineCtx(
    APP_CONFIG.WAV_CHANNELS,
    targetSamples,
    targetRate
  );
  const bufferSource = offlineCtx.createBufferSource();
  bufferSource.buffer = decoded;
  bufferSource.connect(offlineCtx.destination);
  bufferSource.start(0);

  const rendered = await offlineCtx.startRendering();
  const monoSamples = rendered.getChannelData(0);
  const wavBuffer = encodeMonoWav(monoSamples, targetRate);

  if (wavBuffer.byteLength > APP_CONFIG.ANALYZE_MAX_WAV_BYTES) {
    throw new Error(STRINGS.highlights.errors.wavTooLarge);
  }

  return wavBuffer;
}

function stripOuterQuotes(value: string): string {
  return value.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
}

export async function analyzeClipAudio(
  objectUrl: string,
  durationSec: number,
  signal?: AbortSignal
): Promise<AnalyzeAudioResult> {
  const wavBuffer = await extractMono16kWav(objectUrl);

  const res = await fetch(API_ROUTES.ANALYZE, {
    method: 'POST',
    headers: { 'Content-Type': 'audio/wav' },
    body: wavBuffer,
    signal,
  });

  const payload = (await res.json().catch(() => null)) as
    | {
        highlights?: Array<{
          start?: unknown;
          end?: unknown;
          hook?: unknown;
          reason?: unknown;
        }>;
        captions?: Array<{
          start?: unknown;
          end?: unknown;
          text?: unknown;
        }>;
        postCopy?: {
          caption?: unknown;
          hashtags?: unknown[];
        } | null;
        error?: { code?: string; message?: string };
      }
    | null;

  if (!res.ok) {
    if (payload?.error?.code === 'RATE_LIMITED') {
      throw new Error(
        payload.error.message || STRINGS.highlights.errors.rateLimited
      );
    }
    throw new Error(payload?.error?.message || STRINGS.highlights.errors.generic);
  }

  const safeMaxDuration = Math.max(APP_CONFIG.MIN_TRIM_DURATION_SEC, durationSec);

  const highlights: HighlightSuggestion[] = (payload?.highlights || [])
    .slice(0, APP_CONFIG.HIGHLIGHT_COUNT_MAX)
    .map((item, idx) => {
      const rawStart = Number(item.start);
      const rawEnd = Number(item.end);
      const start = Math.max(
        0,
        Math.min(
          safeMaxDuration - APP_CONFIG.MIN_TRIM_DURATION_SEC,
          Number.isFinite(rawStart) ? Math.floor(rawStart) : 0
        )
      );
      const minEnd = Math.min(safeMaxDuration, start + APP_CONFIG.MIN_TRIM_DURATION_SEC);
      const maxEnd = Math.min(safeMaxDuration, start + APP_CONFIG.MAX_OUTPUT_DURATION_SEC);
      const boundedEnd = Math.max(
        minEnd,
        Math.min(maxEnd, Number.isFinite(rawEnd) ? Math.ceil(rawEnd) : minEnd)
      );

      return {
        id: `hl-${Date.now()}-${idx}`,
        start,
        end: boundedEnd,
        hook: stripOuterQuotes(String(item.hook || '')),
        reason: String(item.reason || '').trim(),
      };
    })
    .filter((h) => h.hook.length > 0 && h.end > h.start);

  const captions: CaptionLine[] = (payload?.captions || [])
    .map((item, idx) => {
      const startSec = Math.max(0, Number(item.start) || 0);
      const rawEnd = Number(item.end);
      const endSec = Math.max(
        startSec + 0.5,
        Number.isFinite(rawEnd) ? rawEnd : startSec + APP_CONFIG.CAPTION_DEFAULT_LINE_DURATION_SEC
      );
      return {
        id: `cap-${Date.now()}-${idx}`,
        startSec: Number(startSec.toFixed(2)),
        endSec: Number(endSec.toFixed(2)),
        text: stripOuterQuotes(String(item.text || '')),
      };
    })
    .filter((c) => c.text.length > 0)
    .sort((a, b) => a.startSec - b.startSec);

  let postCopy: PostCopy | null = null;
  if (payload?.postCopy && typeof payload.postCopy === 'object') {
    const caption = stripOuterQuotes(String(payload.postCopy.caption || '')).slice(
      0,
      APP_CONFIG.POST_COPY_MAX_CHARS
    );
    const hashtags = Array.isArray(payload.postCopy.hashtags)
      ? payload.postCopy.hashtags
          .map((t) => String(t).trim().replace(/\s+/g, ''))
          .filter(Boolean)
          .map((t) => (t.startsWith('#') ? t : `#${t}`))
          .slice(0, APP_CONFIG.POST_COPY_HASHTAG_COUNT)
      : [];
    if (caption.length > 0 || hashtags.length > 0) {
      postCopy = { caption, hashtags };
    }
  }

  return { highlights, captions, postCopy };
}
