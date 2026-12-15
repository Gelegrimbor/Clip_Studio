# Clip Studio — Architecture

## 1. Client vs Server Split
* **Browser (React + TypeScript):**
  * Owns all source video files (`File` / Blob URL), video decoding, multi-aspect (`9:16`, `1:1`, `4:5`) `<canvas>` compositing, Web Audio processing (`GainNode` → `DynamicsCompressorNode`), and `MediaRecorder` export (`canvas.captureStream` + `MediaStreamAudioDestinationNode`).
  * **Privacy rule:** The source video file never leaves the browser.
  * For AI analysis (Phase 2), the browser extracts a mono `16kHz` WAV audio buffer and sends only that WAV to the Node server.
* **Node Server (`/server` + `server.ts`):**
  * Exposes `GET /api/health` → `{ ok: true }`.
  * Exposes `POST /api/analyze` → validates `audio/wav` content-type and max payload size (`12 MB`), enforces a `60s` timeout, and invokes Gemini (`GEMINI_MODEL` from `src/config/app.config.ts`) with the server-side `GEMINI_API_KEY`.
  * Returns structured JSON (`highlights`, `captions`, and `postCopy`) or consistent error envelopes `{ error: { code, message } }` with no stack traces.

## 2. Data Flow
1. **Upload (`/`)**: User drops or selects `.mp4` / `.mov` / `.webm` (or loads `/sample.mp4` if present). Browser validates type and duration (`<= 300s`), creates a local object URL, and opens the preview player.
2. **Highlights (`/highlights`)**: Browser decodes audio, resamples to mono `16kHz` WAV → `POST /api/analyze` → Gemini returns 3–5 `highlights`, verbatim BM/EN `captions`, and social `postCopy` (`caption` + 5 `hashtags`) in a single call. Users can preview segments, re-analyze, pick `"Use this"`, or skip directly to manual editing.
3. **Editor (`/editor`)**:
   * **Multi-Aspect Canvas & Captions**: Renders `9:16` (`1080×1920`), `1:1` (`1080×1080`), or `4:5` (`1080×1350`) output with blurred darkened cover background (with optional brand preset hook tint), fit-to-width foreground video with horizontal crop offset, `1x–2x` zoom, and optional camera motion preset (`none`, `slow-push`, `punch-in`, `drift`). Top 2-line auto-shrinking outlined hook text supports `none`, `slide-down`, or `pop` intro animations (`0.6s`). Live captions support `bold-pop`, `karaoke`, `minimal`, and `boxed` styles with word pop-in animation (respecting `prefers-reduced-motion` in live preview while always animating in export). Optional thin bottom progress bar fills in the brand accent colour, and bottom-right corner badge or uploaded PNG watermark scales cleanly per aspect. Web Audio chain applies `GainNode` → `DynamicsCompressorNode`.
   * **Post Copy & Theme**: Editable social post caption (max 150 chars) and 5 hashtags with quick copy buttons (plus manual input fallback if AI failed). Header theme toggle switches dark/light UI tokens while keeping the video canvas dark.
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
  ],
  "postCopy": {
    "caption": "Hujan je terus jam kat Federal Highway. Siapa relate?",
    "hashtags": ["#KLTraffic", "#PodcastMY", "#LepakFM", "#Malaysia", "#ShortClip"]
  }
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
* `/src/config`: `app.config.ts`, `branding.config.ts`, `captionStyles.config.ts`, `motionPresets.config.ts`, `routes.ts`, `breakpoints.ts`
* `/src/content`: `strings.en.ts`
* `/src/components/ui`: `Button`, `Card`, `Input`, `Slider`, `Modal`, `Toast`, `Spinner`, `Skeleton`, `EmptyState`, `ErrorState`
* `/src/components/features`: `AppShell`, `OfflineBanner`, `Uploader`, `HighlightList`, `CaptionEditor`, `PostCopyCard`, `PreviewCanvas`, `ExportBar`
* `/src/pages`: `Upload`, `Highlights`, `Editor`, `NotFound`, `ErrorPage`, `Unsupported`
* `/src/lib`: `video.ts`, `audio.ts`, `captions.ts`, `format.ts`
* `/src/hooks`: `useOnlineStatus.ts`, `useBeforeUnload.ts`, `useBrowserSupport.ts`, `useToast.ts`, `useTheme.ts`
* `/server`: `routes/health.ts`, `routes/analyze.ts`, `middleware/validateWav.ts`, `middleware/errorHandler.ts`
