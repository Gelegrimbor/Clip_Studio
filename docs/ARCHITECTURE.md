# Clip Studio — Architecture

## 1. Client vs Server Split
* **Browser (React + TypeScript):**
  * Owns all source video files (`File` / Blob URL), video decoding, 9:16 `<canvas>` compositing, Web Audio processing (`GainNode` → `DynamicsCompressorNode`), and `MediaRecorder` export (`canvas.captureStream` + `MediaStreamAudioDestinationNode`).
  * **Privacy rule:** The source video file never leaves the browser.
  * For AI analysis (Phase 2), the browser extracts a mono `16kHz` WAV audio buffer and sends only that WAV to the Node server.
* **Node Server (`/server` + `server.ts`):**
  * Exposes `GET /api/health` → `{ ok: true }`.
  * Exposes `POST /api/analyze` → validates `audio/wav` content-type and max payload size (`12 MB`), enforces a `60s` timeout, and invokes Gemini (`GEMINI_MODEL` from `src/config/app.config.ts`) with the server-side `GEMINI_API_KEY`.
  * Returns structured JSON or consistent error envelopes `{ error: { code, message } }` with no stack traces.

## 2. Data Flow
1. **Upload (`/`)**: User drops or selects `.mp4` / `.mov` / `.webm` (or loads `/sample.mp4` if present). Browser validates type and duration (`<= 300s`), creates a local object URL, and opens the preview player.
2. **Highlights (`/highlights`)**: Browser decodes audio, resamples to mono `16kHz` WAV → `POST /api/analyze` → Gemini returns 3–5 `highlights` + verbatim BM/EN `captions`. Users can preview segments, re-analyze, pick `"Use this"`, or skip directly to manual editing.
3. **Editor (`/editor`)**:
   * **9:16 Canvas & Captions**: Renders blurred darkened cover background (with optional brand preset hook tint), fit-to-width foreground video with horizontal crop offset and `1x–2x` zoom, top 2-line auto-shrinking outlined hook text, live active caption in the brand accent colour, and bottom-right corner badge or uploaded PNG watermark. Web Audio chain applies `GainNode` → `DynamicsCompressorNode`.
   * **Branding & Export**: `canvas.captureStream(30)` + `MediaStreamAudioDestinationNode` → `MediaRecorder` preferring `video/mp4;codecs=avc1,mp4a.40.2`, falling back to `video/webm;codecs=vp9,opus`. Active brand presets (`Lepak FM`, `Kopi Radio`) append a `2s` `"Listen now"` end card. Completed exports are added to the in-memory `Exported this session` list.

## 3. Gemini Request / Response Schema (`POST /api/analyze`)
* **Request:** `Content-Type: audio/wav` binary body (mono 16kHz WAV, max `12 MB`).
* **Response (200 OK):**
```json
{
  "highlights": [
    {
      "start": 74,
      "end": 108,
      "hook": "Why KL drivers refuse to use signals in rain",
      "reason": "Instant relatable hook in the first two seconds."
    }
  ],
  "captions": [
    {
      "start": 0,
      "end": 4,
      "text": "One drop of rain on Federal Highway"
    }
  ]
}
```
* **Error Envelope (4xx / 5xx):**
```json
{
  "error": {
    "code": "INVALID_AUDIO",
    "message": "Plain-language explanation."
  }
}
```

## 4. Folder Map
* `/docs`: `PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `TASKS.md`
* `/src/styles`: `tokens.css`, `global.css`
* `/src/config`: `app.config.ts`, `branding.config.ts`, `routes.ts`, `breakpoints.ts`
* `/src/content`: `strings.en.ts`
* `/src/components/ui`: `Button`, `Card`, `Input`, `Slider`, `Modal`, `Toast`, `Spinner`, `Skeleton`, `EmptyState`, `ErrorState`
* `/src/components/features`: `AppHeader`, `OfflineBanner`, `Uploader`, `HighlightList`, `CaptionEditor`, `PreviewCanvas`, `ExportBar`
* `/src/pages`: `Upload`, `Highlights`, `Editor`, `NotFound`, `ErrorPage`, `Unsupported`
* `/src/lib`: `video.ts`, `audio.ts`, `captions.ts`, `format.ts`
* `/src/hooks`: `useOnlineStatus.ts`, `useBeforeUnload.ts`, `useBrowserSupport.ts`, `useToast.ts`
* `/server`: `routes/health.ts`, `routes/analyze.ts`, `middleware/validateWav.ts`, `middleware/errorHandler.ts`
