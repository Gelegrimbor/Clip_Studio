# Clip Studio — Implementation Tasks

## Step 0: Project Setup & Docs
- [x] Initialize git repository and configure GitHub remote (`origin` → `https://github.com/jjs-mpa/Clip_Studio.git`)
- [x] Create `/docs/PRD.md`, `/docs/DESIGN.md`, `/docs/ARCHITECTURE.md`, `/docs/TASKS.md`
- [x] Set up `/src/styles/tokens.css` (from `DESIGN.md`) and `/src/styles/global.css` (no hardcoded hex/px/ms in components)
- [x] Set up `/src/config/app.config.ts`, `branding.config.ts`, `routes.ts`, `breakpoints.ts`
- [x] Set up `/src/content/strings.en.ts` (centralized UI copy)
- [x] Set up reusable UI primitives in `/src/components/ui`
- [x] Set up hooks (`useOnlineStatus`, `useBeforeUnload`, `useBrowserSupport`, `useToast`)
- [x] Set up routing (`/`, `/highlights`, `/editor`, `404`), global ErrorBoundary (`ErrorPage`), Unsupported browser check (`Unsupported`), and Offline banner
- [x] Refactor `/server` routes (`GET /api/health`, `POST /api/analyze` mono 16kHz WAV handler) & middleware (`validateWav`, `errorHandler`)

## Phase 1: Vertical Render + Export
- [x] Upload screen with drag-and-drop, file validation (MP4/MOV/WebM, duration ≤ 5 min), and inline preview player
- [x] Conditional `"Use sample"` button probing `/public/sample.mp4` (hidden automatically if missing)
- [x] In-memory `"Exported this session"` list with empty state when none
- [x] 9:16 `<canvas>` preview renderer: blurred & darkened cover background, fit-to-width foreground with crop offset & zoom (`1x–2x`)
- [x] Trim controls: start/end numeric/timecode inputs + range sliders capped by config max output (`60s`)
- [x] Top hook text rendering on canvas: bold, outlined, max 2 lines, auto-shrinking to fit
- [x] Optional bottom-right PNG watermark upload and canvas placement
- [x] Web Audio pipeline (`GainNode` → `DynamicsCompressorNode`) for live preview and export
- [x] In-browser export (`canvas.captureStream` + `MediaStreamAudioDestinationNode` → `MediaRecorder`), codec detection (`video/mp4;codecs=avc1,mp4a.40.2` else `video/webm;codecs=vp9,opus`), format badge, progress bar, Cancel, and Download
- [x] Verify `DESIGN.md` pre-delivery checklist for Phase 1

## Phase 2: AI Highlights + Captions
- [x] Decode audio in browser → encode mono 16kHz WAV → `POST /api/analyze`
- [x] Wire Gemini structured response (`highlights` + `captions`) into Highlights & Editor screens
- [x] Highlight cards playback preview, "Re-analyze", and "Use this" filling trim range + hook text
- [x] Caption editor: editable text, start/end timestamps, global offset nudge (`-1s` to `+1s`), add/delete lines
- [x] Render active caption onto 9:16 canvas and include in exported video
- [x] Error state with retry + instant fallback to manual editing

## Phase 3: Branding & Final Polish
- [x] Wire brand preset switcher (`None`, `Lepak FM`, `Kopi Radio`) from `branding.config.ts`
- [x] Apply brand preset accent colour for captions & hook backdrop tint and corner logo watermark
- [x] Render 2s branded end card with logo + `"Listen now"` at the end of exported video
- [x] Final end-to-end verification across all breakpoints and `DESIGN.md` pre-delivery checklist
