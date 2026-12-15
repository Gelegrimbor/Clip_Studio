# Product Requirements Document: Clip Studio

**One-liner:** Turns 3–5 minute horizontal podcast/talk-show clips into branded 9:16 vertical shorts for TikTok, Reels, and Shorts.  
**Stack & Timeline:** React + TypeScript frontend, Node server (Google AI Studio Build). 1-day hackathon build; next-day demo.  
**Demo Brands:** Lepak FM, Kopi Radio.

---

## 1. Problem Statement
Social media and podcast teams at Malaysian radio and podcast networks spend excessive time converting horizontal studio clips into vertical shorts. Today, producing a single short requires scrubbing raw footage to find punchy moments, manual cutting, typing bilingual Bahasa Malaysia/English captions from scratch, fixing off-centre crops, and bouncing between multiple editing and branding tools. Clip Studio consolidates this into a single browser-based workflow—building on an existing personal Python batch tool's layout logic—so teams can go from raw clip to branded 9:16 export in minutes.

## 2. Target Users & Personas
* **Aina, Social Media Producer:** Manages daily TikTok and Reels output for 2–3 radio shows. Needs to turn 5–10 studio clips into branded shorts per shift without opening heavy desktop NLEs.
* **Hafiz, Podcast Producer:** Edits long-form talk shows and wants quick, on-brand promo clips for guests and hosts. Values accurate BM/English code-switched captions and fast manual tweaks over complex timelines.

## 3. Goals & Success Metrics
* **Hackathon Demo:**
  * Complete end-to-end flow (upload → AI highlight → edit/brand → browser export) in under 3 minutes live.
  * Zero crashes or unhandled states during demo; fallback to manual editing works if API fails.
  * Exported 9:16 video plays cleanly with synced BM/EN captions, audio levelling, and Lepak FM / Kopi Radio branding.
* **Real-World Use:**
  * Reduce time to produce one branded short from ~25–40 minutes to **under 5 minutes**.
  * ≥80% of AI-suggested highlights accepted with only minor trim/caption nudges.
  * 100% brand consistency (correct watermark, accent colour, end card) across exported shorts.

## 4. User Stories
1. As a social producer, I want to drag-and-drop a 3–5 minute horizontal clip (or load a sample) so that I can start editing without waiting for a large video upload.
2. As a social producer, I want AI to listen to the audio and suggest 3–5 viral-worthy highlights with hook lines so that I don't have to scrub the full clip manually.
3. As a podcast producer, I want to re-analyze the audio if the first suggestions miss the mark so that I can get fresh clip options.
4. As a social producer, I want to adjust crop offset, zoom, trim points, and audio boost in a 9:16 preview so that the speaker stays centred and audible.
5. As a podcast producer, I want editable BM/English code-switched captions with a timing nudge so that local slang and phrasing stay natural and synced.
6. As a social producer, I want to apply a one-click brand preset (Lepak FM or Kopi Radio) so that watermarks, accent colours, and end cards are applied consistently.
7. As a user, I want to edit and export manually even if AI fails so that my workflow is never blocked by API issues.

## 5. Functional Requirements

### Architecture & Privacy Constraints
* **Local-first video:** Source video never leaves the browser. The client extracts a mono 16kHz WAV audio file and sends only that WAV to the Node server.
* **Server-side AI:** Node server calls Gemini using a server-side API key (never exposed to the client).
* **Session-only state:** No accounts or database; "Exported this session" list is stored in memory only.

### Screen 1: Upload
* Drag-and-drop zone and file picker supporting `.mp4`, `.mov`, and `.webm` (max duration: 5 minutes, enforced via config).
* **"Use sample"** button loading a pre-bundled demo clip (rights-cleared) for instant testing.
* Client-side validation for file type, duration limit, and corrupt files with clear error states.
* Client-side audio extraction to mono 16kHz WAV upon clip selection.

### Screen 2: Pick Highlight
* Sends mono 16kHz WAV to Node server → Gemini returns 3–5 highlight suggestions (15–60s each), each with start/end timestamps, a suggested **hook line**, and a brief **reason**.
* Preview playback of each suggested segment directly on the source video.
* **"Re-analyze"** action to request a new set of highlights.
* **"Skip to manual edit"** option available immediately or on AI failure.

### Screen 3: Edit & Export
* **9:16 Preview Canvas:** Vertical frame with blurred background fill, foreground horizontal clip, and live overlay rendering.
* **Framing & Timing:** Controls for horizontal crop offset, zoom level, start/end trim handles, and audio boost/levelling toggle.
* **Hook & Captions:** Editable hook text overlay; auto-generated BM/English captions preserving code-switching as spoken, with inline text editing and global/segment timing nudge (ms).
* **Brand Presets:** One-click switcher for **Lepak FM** and **Kopi Radio** applying logo watermark, accent colour, and branded end card.
* **In-Browser Export:** Renders and downloads `.mp4` (with automatic `.webm` fallback if MP4 encoding is unsupported). Adds completed file to in-memory "Exported this session" list.

## 6. Non-Functional Requirements
* **Reliability & States:** Every screen implements explicit empty, loading, error, and success states. Includes global React Error Boundary, 404 page, unsupported-browser detection page, and offline status banner.
* **Accessibility:** Full keyboard navigation, visible focus states, WCAG AA contrast (≥4.5:1), and `prefers-reduced-motion` support.
* **Responsiveness:** Usable across 375px–1440px viewports.
* **Maintainability:** Zero hardcoded magic values—all styling via design tokens, limits/presets in a central config file, and UI copy in a dedicated strings file.
* **Data Privacy:** Demo uses only rights-cleared clips. Production deployment requires a paid, company-approved Gemini API account (free-tier data may be used by Google for product improvement).

## 7. Out of Scope
* Auto-posting or social platform integrations (TikTok/IG/YouTube APIs).
* Automated speaker or face tracking.
* Source videos longer than 5 minutes.
* User accounts, authentication, or persistent database storage.
* Multi-language UI localization (UI is English; captions support BM/EN).

## 8. Risks & Mitigations
| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Browser MP4 export support** | Safari/Firefox/older browsers may lack WebCodecs/MediaRecorder MP4 support. | Detect codec support at runtime; fall back cleanly to `.webm` download and show an unsupported-browser page if MediaRecorder/Canvas capture is unavailable. |
| **AI timestamp accuracy** | Gemini audio timestamps may drift by 1–3 seconds or cut mid-word. | Expose trim handles and caption timing nudge controls; default to "AI suggests, user decides" with full manual override. |
| **API quota / latency** | Hackathon demo hits rate limits or slow response times. | Send lightweight mono 16kHz WAV only; cache sample clip's AI response as a backup; allow instant fallback to manual editing. |
| **Audio/data privacy** | Unreleased studio audio sent to free-tier API could be used for training. | Restrict hackathon demo to rights-cleared/sample clips; document paid enterprise API key as a hard prerequisite for company rollout. |

## 9. Build Phases (1-Day Plan)
* **Phase 1: Render + Export (Core Pipeline)** — Upload screen, "Use sample" clip, 9:16 canvas preview with blurred background, crop/zoom/trim, audio boost, and in-browser MP4/WebM export.
* **Phase 2: AI Highlights + Captions** — Client-side 16kHz WAV extraction, Node server Gemini endpoint, Pick Highlight screen (3–5 suggestions + re-analyze), and editable BM/EN captions with timing nudge.
* **Phase 3: Branding & Polish** — Lepak FM & Kopi Radio presets (watermark, accent colour, end card), session export list, error boundaries/offline banner/404, accessibility pass, and token/config/strings cleanup.

## 10. Demo Script Outline (3 Minutes)
* **0:00–0:30 | The Problem:** Show how long it takes today to turn a 4-minute horizontal radio clip into a branded TikTok with BM/EN captions. Introduce Clip Studio.
* **0:30–1:00 | Upload & Privacy:** Click **"Use sample"** (or drop a clip). Highlight that the video stays in the browser—only lightweight mono audio goes to Gemini.
* **1:00–1:45 | AI Highlights:** Show the 3–5 suggested highlights with hook lines and reasons. Preview one, pick it, and mention manual fallback.
* **1:45–2:30 | Edit & Brand:** Adjust crop/zoom, tweak a BM/EN code-switched caption and timing nudge, and toggle between **Lepak FM** and **Kopi Radio** presets to show instant watermark/colour/end-card updates.
* **2:30–3:00 | Export & Close:** Export MP4 in-browser, play the downloaded 9:16 short, and state next steps for real-world rollout (paid API account, team presets).
