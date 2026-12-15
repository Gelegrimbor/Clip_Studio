FIRST MESSAGE SCOPE: You already generated a first version from the Stitch designs. Now REFACTOR it to match this spec. Do Step 0 (project setup + docs) and Phase 1 ONLY. Keep any existing AI/backend code, but do not wire it into the UI or work on Phase 2 or 3 yet. When Phase 1 is done, stop, update /docs/TASKS.md, and give me a short checklist of what to test.

Attached:
- PRD.md: product requirements. Copy to /docs/PRD.md.
- DESIGN.md: design system, the source of truth for tokens and components.
- The Stitch files in /design are layout reference only. Rebuild in React using DESIGN.md tokens; never copy hardcoded colours or classes from the Stitch HTML.

---

Build "Clip Studio": a web app that turns a 3–5 minute horizontal podcast/talk-show clip into a branded 9:16 vertical short.
- Follow DESIGN.md strictly.
- Match the Stitch screens for layout.

## Step 0: project setup (do first)
Create the docs and keep them updated after every change:
- /docs/PRD.md: copy of the attached PRD.
- /docs/ARCHITECTURE.md: client vs server split, data flow, Gemini request/response schema, folder map.
- /docs/TASKS.md: phase checklist below; tick items as completed.
- /docs/DESIGN.md: copy of the attached design system.

Folder structure:
- /src/styles: tokens.css (from DESIGN.md), global.css
- /src/config: app.config.ts (all limits, defaults and GEMINI_MODEL), branding.config.ts (presets), routes.ts
- /src/content: strings.en.ts (all UI text, no inline strings)
- /src/components/ui: Button, Card, Input, Slider, Modal, Toast, Spinner, Skeleton, EmptyState, ErrorState
- /src/components/features: Uploader, HighlightList, CaptionEditor, PreviewCanvas, ExportBar
- /src/pages: Upload, Highlights, Editor, NotFound, ErrorPage, Unsupported
- /src/lib: video, audio (WAV encode), captions, format utils
- /src/hooks
- /server: routes, middleware (validation, error handler)

## No hardcoding
- All design values come from CSS variables in tokens.css. No hex, px or ms values in components.
- All limits and defaults live in app.config.ts: max upload 5 min, max output 60s, canvas 1080x1920, fps 30, gain range, highlight count, caption words per line.
- GEMINI_MODEL lives in app.config.ts. Default to the fastest free-tier model available (e.g. Gemini 4 Hydrogen). Never hardcode the model name elsewhere.
- All UI text lives in strings.en.ts.
- Branding presets live in branding.config.ts.
- Secrets only in server env (GEMINI_API_KEY). Never in client code.

## App essentials
- Routing: / (Upload), /highlights, /editor, plus a 404 NotFound page with a "Back to start" button.
- Global React ErrorBoundary → ErrorPage with "Try again" and "Start over".
- Unsupported browser page if canvas.captureStream or MediaRecorder is missing (recommend Chrome).
- Every screen has empty, loading (skeleton or spinner with text), error (role="alert" + retry), success (toast) and disabled states.
- File validation: type (mp4/mov/webm), duration ≤ config max, friendly messages.
- Warn before leaving the page if there are unsaved edits or an export is running.
- Offline banner when navigator.onLine is false; AI features disabled, manual editing still works.
- Accessibility: keyboard navigation, visible focus, aria-labels on icon buttons, prefers-reduced-motion.
- Responsive at 375, 768, 1024, 1440 with no horizontal scroll.
- HTML meta: title, description, favicon, theme-color, Open Graph tags.
- Icons: lucide-react only. No emojis.

## Architecture
- Client (React + TypeScript): all video work happens in the browser (canvas + Web Audio + MediaRecorder). Never upload the video file.
- Server (Node): POST /api/analyze receives mono 16kHz WAV only, calls Gemini (GEMINI_MODEL from config) with the server-side key, returns JSON.
  - Validate content type and size (limit about 12 MB). Timeout 60s.
  - Consistent JSON errors: { error: { code, message } }. No stack traces to the client.
  - GET /api/health returns { ok: true }.

## Design references and fixes to the Stitch screens
- Ignore placeholder data in the screens (names, thumbnails, people, real station names).
- Use fictional branding only: presets "None", "Lepak FM", "Kopi Radio".
- Header right: brand preset switcher. No accounts or team badge.
- "Recent exports" → "Exported this session": in-memory list, empty state when none.
- Highlights: only the top pick's "Use this" is a primary button; others are secondary.
- Stepper: completed steps clickable to go back; future steps disabled.
- Hook and captions on the canvas: plain bold text with outline. No boxes, no quotes.
- Caption editor: auto-growing textarea per line, start + end time, add/delete line.
- Export bar states: idle → "Export" button; exporting → progress + Cancel; done → "Download" + detected format badge.
- Mobile (<1024px): stack editor as preview → tabs → controls.
- "Use sample" loads /public/sample.mp4 (I will add the file). If it's missing, hide the button.

## Phase 1: vertical render + export (build and verify first, then STOP and tell me what to test)
- Upload with drag-and-drop and preview player.
- Trim: start/end inputs + range slider (max from config).
- Canvas output:
  - Background: same video scaled to cover, blurred, darkened.
  - Foreground: video fit to width; crop offset slider + zoom slider (1x–2x).
- Hook text at top: bold, outlined, max 2 lines, auto-shrink to fit.
- Optional watermark PNG, bottom-right.
- Audio: GainNode → DynamicsCompressor.
- Export: canvas.captureStream + MediaStreamAudioDestinationNode → MediaRecorder.
  - Prefer 'video/mp4;codecs=avc1,mp4a.40.2' if supported, else 'video/webm;codecs=vp9,opus'. Show a format badge.
  - Progress bar, Cancel button, Download button.

## Phase 2: AI highlights + captions
- Decode audio in the browser → mono 16kHz WAV → POST /api/analyze.
- Gemini response schema:
  { "highlights": [{ "start": number, "end": number, "hook": string, "reason": string }],
    "captions":   [{ "start": number, "end": number, "text": string }] }
  - 3–5 highlights, 15–60s each, timestamps in seconds.
  - Hooks max 8 words, in the speaker's language (BM or English).
  - Captions verbatim, keep BM/English code-switching, 2–5 words per line.
- Highlight cards: "Use this" sets the trim range and fills the hook text.
- Caption editor: editable text + start/end, global offset nudge (-1s to +1s).
- Render the active caption on the canvas and include it in the export.
- If AI fails, show an error with retry. Manual editing must always work.

## Phase 3: branding
- Preset dropdown from branding.config.ts: "None" (default), "Lepak FM", "Kopi Radio".
- A preset sets the accent colour for captions and hook background, the logo watermark (upload), and a 2s end card with the logo + "Listen now".

## Out of scope
Auto-posting, speaker tracking, face detection, videos over 5 min, user accounts, database.

## Working rules
- Build one phase at a time. After each phase, run the DESIGN.md pre-delivery checklist, update /docs/TASKS.md, then stop and list what I should test.
