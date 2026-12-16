import express, { Router } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { APP_CONFIG } from '../../src/config/app.config.ts';
import { ApiError } from '../middleware/errorHandler.ts';
import { rateLimitAnalyze } from '../middleware/rateLimitAnalyze.ts';
import { validateWavRequest } from '../middleware/validateWav.ts';

export const analyzeRouter = Router();

function createGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function stripJsonFence(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    highlights: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          start: { type: Type.NUMBER },
          end: { type: Type.NUMBER },
          hook: { type: Type.STRING },
          reason: { type: Type.STRING },
        },
        required: ['start', 'end', 'hook', 'reason'],
      },
    },
    captions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          start: { type: Type.NUMBER },
          end: { type: Type.NUMBER },
          text: { type: Type.STRING },
        },
        required: ['start', 'end', 'text'],
      },
    },
    postCopy: {
      type: Type.OBJECT,
      properties: {
        caption: { type: Type.STRING },
        hashtags: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['caption', 'hashtags'],
    },
  },
  required: ['highlights', 'captions', 'postCopy'],
};

function isTransientUpstreamError(err: unknown): boolean {
  const rawMsg = err instanceof Error ? err.message : '';
  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : 0;
  return (
    status === 503 ||
    status === 504 ||
    status === 500 ||
    (err as { name?: string })?.name === 'AbortError' ||
    /UNAVAILABLE|DEADLINE_EXCEEDED|high demand|aborted|timed?\s*out/i.test(rawMsg)
  );
}

analyzeRouter.post(
  '/analyze',
  rateLimitAnalyze,
  express.raw({
    type: ['audio/wav', 'audio/x-wav'],
    limit: APP_CONFIG.ANALYZE_MAX_WAV_BYTES,
  }),
  validateWavRequest,
  async (req, res, next) => {
    const overallController = new AbortController();
    const overallTimeoutId = setTimeout(
      () => overallController.abort(),
      APP_CONFIG.ANALYZE_TIMEOUT_MS
    );

    try {
      if (!process.env.GEMINI_API_KEY) {
        throw new ApiError(
          500,
          'API_KEY_MISSING',
          'AI is unavailable right now – edit manually'
        );
      }

      const ai = createGeminiClient();
      const wavBuffer = req.body as Buffer;
      const wavBase64 = wavBuffer.toString('base64');

      // Calculate approximate duration from mono 16kHz 16-bit PCM bytes
      const approxDurationSec = Math.max(
        1,
        Math.round((wavBuffer.length - 44) / (APP_CONFIG.WAV_SAMPLE_RATE_HZ * 2))
      );

      const prompt = `Listen to this mono 16kHz audio clip (~${approxDurationSec} seconds total) and return structured JSON:
1) "highlights": ${
        approxDurationSec < 45
          ? `1 to 3 engaging vertical-short moments (${APP_CONFIG.MIN_TRIM_DURATION_SEC}–${Math.min(approxDurationSec, APP_CONFIG.HIGHLIGHT_MAX_SEC)} seconds each)`
          : `${APP_CONFIG.HIGHLIGHT_COUNT_MIN} to ${APP_CONFIG.HIGHLIGHT_COUNT_MAX} engaging vertical-short moments (${APP_CONFIG.HIGHLIGHT_MIN_SEC}–${APP_CONFIG.HIGHLIGHT_MAX_SEC} seconds each)`
      }, ranked strongest first. Even if speech is sparse, suggest at least 1 highlight covering the best moment unless the audio is completely silent.
   - "start" and "end": timestamps in seconds from 0 to ${approxDurationSec}.
   - "hook": punchy hook headline, maximum ${APP_CONFIG.HOOK_MAX_WORDS} words, written in the speaker's language (Bahasa Malaysia or English), with no surrounding quotation marks.
   - "reason": 1 short sentence explaining why this moment hooks viewers.
2) "captions": verbatim timed captions across the clip preserving Bahasa Malaysia and English code-switching exactly as spoken.
   - ${APP_CONFIG.CAPTION_WORDS_PER_LINE_MIN} to ${APP_CONFIG.CAPTION_WORDS_PER_LINE_MAX} words per line.
   - "start" and "end": timestamps in seconds from 0 to ${approxDurationSec}.
   - "text": verbatim caption line with no surrounding quotation marks (return [] if there is no speech).
3) "postCopy": social post metadata for sharing this short clip:
   - "caption": 1 engaging social post caption (maximum ${APP_CONFIG.POST_COPY_MAX_CHARS} characters, matching the speaker's Bahasa Malaysia / English mix, with no surrounding quotation marks).
   - "hashtags": array of ${APP_CONFIG.POST_COPY_HASHTAG_COUNT} relevant hashtags, each starting with "#".`;

      const contents = {
        parts: [
          {
            inlineData: {
              mimeType: 'audio/wav',
              data: wavBase64,
            },
          },
          { text: prompt },
        ],
      };

      const callModel = async (
        model: string,
        useLowThinking: boolean,
        signal: AbortSignal
      ) => {
        return ai.models.generateContent({
          model,
          contents,
          config: {
            abortSignal: signal,
            ...(useLowThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              'You are an editorial video producer for Malaysian radio and podcast shorts. Return clean JSON matching the requested schema only.',
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
          },
        });
      };

      const delay = (ms: number) =>
        new Promise<void>((resolve) => setTimeout(resolve, ms));

      const invokeWithFallback = async () => {
        const primaryController = new AbortController();
        const primaryTimer = setTimeout(
          () => primaryController.abort(),
          APP_CONFIG.ANALYZE_PRIMARY_TIMEOUT_MS
        );
        const onOverallAbort = () => primaryController.abort();
        overallController.signal.addEventListener('abort', onOverallAbort, {
          once: true,
        });

        try {
          return await Promise.race([
            callModel(
              APP_CONFIG.GEMINI_MODEL,
              true,
              primaryController.signal
            ),
            new Promise<never>((_, reject) => {
              primaryController.signal.addEventListener(
                'abort',
                () =>
                  reject(
                    new Error(
                      `Primary model ${APP_CONFIG.GEMINI_MODEL} timed out`
                    )
                  ),
                { once: true }
              );
            }),
          ]);
        } catch (primaryErr) {
          clearTimeout(primaryTimer);
          overallController.signal.removeEventListener('abort', onOverallAbort);

          if (
            overallController.signal.aborted ||
            !isTransientUpstreamError(primaryErr)
          ) {
            throw primaryErr;
          }

          console.warn(
            `[POST /api/analyze] Primary model ${APP_CONFIG.GEMINI_MODEL} unavailable, trying ${APP_CONFIG.GEMINI_FALLBACK_MODEL}`
          );

          try {
            return await callModel(
              APP_CONFIG.GEMINI_FALLBACK_MODEL,
              false,
              overallController.signal
            );
          } catch (fallbackErr) {
            if (
              overallController.signal.aborted ||
              !isTransientUpstreamError(fallbackErr)
            ) {
              throw fallbackErr;
            }
            await delay(1500);
            if (overallController.signal.aborted) throw fallbackErr;
            return await callModel(
              APP_CONFIG.GEMINI_FALLBACK_MODEL,
              false,
              overallController.signal
            );
          }
        } finally {
          clearTimeout(primaryTimer);
          overallController.signal.removeEventListener('abort', onOverallAbort);
        }
      };

      const result = await Promise.race([
        invokeWithFallback(),
        new Promise<never>((_, reject) => {
          overallController.signal.addEventListener(
            'abort',
            () =>
              reject(
                new ApiError(
                  504,
                  'TIMEOUT',
                  'Gemini took too long to respond (high demand). Retry in a moment or edit manually.'
                )
              ),
            { once: true }
          );
        }),
      ]);

      const rawText = stripJsonFence(result.text ?? '{}');
      const parsed = JSON.parse(rawText) as {
        highlights?: unknown[];
        captions?: unknown[];
        postCopy?: { caption?: unknown; hashtags?: unknown[] } | null;
      };

      let normalizedPostCopy: { caption: string; hashtags: string[] } | null = null;
      if (parsed.postCopy && typeof parsed.postCopy === 'object') {
        const rawCap = String(parsed.postCopy.caption ?? '')
          .trim()
          .replace(/^["'“”]+|["'“”]+$/g, '')
          .slice(0, APP_CONFIG.POST_COPY_MAX_CHARS);
        const rawTags = Array.isArray(parsed.postCopy.hashtags)
          ? parsed.postCopy.hashtags
              .map((t) => String(t).trim().replace(/\s+/g, ''))
              .filter(Boolean)
              .map((t) => (t.startsWith('#') ? t : `#${t}`))
              .slice(0, APP_CONFIG.POST_COPY_HASHTAG_COUNT)
          : [];
        if (rawCap || rawTags.length > 0) {
          normalizedPostCopy = {
            caption: rawCap,
            hashtags: rawTags,
          };
        }
      }

      res.json({
        highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
        captions: Array.isArray(parsed.captions) ? parsed.captions : [],
        postCopy: normalizedPostCopy,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        next(err);
        return;
      }

      const rawMsg = err instanceof Error ? err.message : '';
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: unknown }).status)
          : 0;

      console.error('[POST /api/analyze]', status || 'ERR', rawMsg);

      if (
        status === 429 ||
        /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMsg)
      ) {
        next(
          new ApiError(
            429,
            'QUOTA_EXCEEDED',
            'Gemini free-tier quota exceeded. Wait a moment to retry or edit manually.'
          )
        );
        return;
      }

      if (
        status === 401 ||
        status === 403 ||
        /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)
      ) {
        next(
          new ApiError(
            status || 403,
            'API_KEY_INVALID',
            'Gemini API key was rejected. Check Settings > Secrets or edit manually.'
          )
        );
        return;
      }

      if (
        status === 503 ||
        status === 504 ||
        /UNAVAILABLE|DEADLINE_EXCEEDED|high demand|timed?\s*out/i.test(rawMsg)
      ) {
        next(
          new ApiError(
            503,
            'MODEL_UNAVAILABLE',
            'Gemini models are temporarily experiencing high demand. Retry shortly or edit manually.'
          )
        );
        return;
      }

      next(
        new ApiError(
          502,
          'ANALYZE_FAILED',
          'AI is unavailable right now – edit manually'
        )
      );
    } finally {
      clearTimeout(overallTimeoutId);
    }
  }
);
