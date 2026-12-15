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

## Phase 4: Polish Features
- [x] Add caption style presets (`/src/config/captionStyles.config.ts`: `Bold Pop`, `Karaoke`, `Minimal`, `Boxed`) with visual chips picker and word pop-in scale animation (respects `prefers-reduced-motion` in UI; export always animates)
- [x] Add motion presets (`/src/config/motionPresets.config.ts`: `None`, `Slow push-in`, `Punch-in`, `Drift`) layered over user crop/zoom in Framing panel and canvas export
- [x] Add hook intro animations (`None`, `Slide down`, `Pop`) over first `0.6s` in Hook tab, preview, and export
- [x] Add bottom progress bar overlay toggle (default on) in brand accent colour in preview and export
- [x] Add export aspect sizes (`9:16` `1080×1920`, `1:1` `1080×1080`, `4:5` `1080×1350`) in `app.config.ts` with proportional canvas layout scaling
- [x] Extend `POST /api/analyze` schema with `postCopy` (`caption` ≤ 150 chars + 5 `hashtags`) and render editable `Post copy` card in Editor with Copy buttons and manual empty state; document in `/docs/ARCHITECTURE.md`
- [x] Add dark/light theme toggle in header with `[data-theme="light"]` token overrides in `tokens.css` (canvas stays dark), `localStorage` persistence (`try/catch`), `prefers-color-scheme` default, and ≥ 4.5:1 contrast check
- [x] Verify `DESIGN.md` pre-delivery checklist for both dark and light themes

## Phase 5: Firebase Cloud Sync (Minimal)
- [x] Provision Firebase Firestore & Auth (`asia-southeast1`) with `firebase-applet-config.json` and `firebase-blueprint.json` (no Firebase Storage; video/audio stay local)
- [x] Implement anonymous sign-in on app load (`src/lib/firebase.ts`) with graceful fallback (`"Cloud save unavailable"`) when unavailable
- [x] Write, ESLint-validate (`@firebase/eslint-plugin-security-rules`), and deploy strict user-scoped `/firestore.rules` (`users/{uid}/projects` and `users/{uid}/exports`)
- [x] Add `"Save project"` button + debounced (`2s`) autosave in Editor and `"Saved"` / `"Saving…"` / `"Offline"` / `"Cloud save unavailable"` header status chip
- [x] Add `"Saved projects"` list on Upload screen with **Open** (source file name + duration match check & mismatch continue modal) and **Delete** (confirm modal)
- [x] Upgrade `"Exported this session"` to `"Recent exports"` backed by Firestore `users/{uid}/exports` with in-memory offline fallback
- [x] Document Firestore schema and security rules in `/docs/ARCHITECTURE.md`
