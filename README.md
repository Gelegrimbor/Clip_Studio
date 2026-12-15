<div align="center">

<img src="docs/readme/banner.svg" alt="Clip Studio — turn studio talk into 9:16 shorts" width="100%"/>

<br/>

![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-111111?style=for-the-badge&logo=express&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_API-7C3AED?style=for-the-badge&logo=googlegemini&logoColor=white)

**Drop a podcast clip. Get a scroll-stopping vertical short.**
<br/>
AI finds the best moments, writes BM/English captions, and your video never leaves the browser.

[Features](#-features) · [How it works](#-how-it-works) · [Quick start](#-quick-start) · [Make it yours](#-make-it-yours) · [Roadmap](#-roadmap)

</div>

---

## 🤔 Why Clip Studio?

Turning one long podcast or talk-show segment into a short usually means:

- ⏳ scrubbing through minutes of footage looking for the good bit
- ✂️ cutting it by hand
- ⌨️ typing captions line by line
- 🎯 fixing crops when the speaker is off-centre
- 🔀 jumping between 3+ different tools

**Clip Studio does all of that in one tab, in three steps.**

---

## ✨ Features

| | Feature | What it does |
|:-:|---|---|
| 🧠 | **AI highlights** | Listens to the audio and suggests 3–5 punchy 15–60s moments, each with a hook line and a reason |
| 💬 | **BM / English captions** | Verbatim captions that keep Malaysian code-switching *as spoken*, fully editable with a ±1s timing nudge |
| 📐 | **16:9 → 9:16 reframing** | Blurred background fill, crop offset, 1×–2× zoom, live 1080×1920 preview |
| 🪝 | **Hook text** | Bold, outlined, auto-shrinking 2-line title that grabs attention in the first second |
| 🔊 | **Audio boost** | Gain + compressor so quiet mics hit hard without clipping |
| 🏷️ | **Brand presets** | One click for accent colour, corner badge or your PNG logo, and a 2s "Listen now" end card |
| 📦 | **In-browser export** | MP4 (H.264/AAC) when your browser supports it, WebM fallback, with progress and cancel |
| 🛟 | **Works without AI** | If the AI is down or out of quota, manual trim, captions, branding and export still work |

---

## 🎬 How it works

```mermaid
flowchart LR
    A["📤 Upload<br/><sub>mp4 · mov · webm<br/>max 5 min</sub>"] --> B["🎧 Pick highlight<br/><sub>AI suggests 3–5 moments</sub>"]
    B --> C["🎨 Edit & export<br/><sub>crop · captions · brand</sub>"]
    C --> D["📱 9:16 short<br/><sub>MP4 / WebM</sub>"]
    B -. "AI unavailable?" .-> C

    style A fill:#26232F,stroke:#7C3AED,color:#F4F4F5
    style B fill:#26232F,stroke:#7C3AED,color:#F4F4F5
    style C fill:#26232F,stroke:#7C3AED,color:#F4F4F5
    style D fill:#7C3AED,stroke:#C4B5FD,color:#FFFFFF
```

### 🔒 Privacy by design

```mermaid
sequenceDiagram
    autonumber
    participant B as 🖥️ Your browser
    participant S as ⚙️ Node server
    participant G as ✦ Gemini

    Note over B: Video stays here. Always.
    B->>B: Decode audio → mono 16kHz WAV
    B->>S: POST /api/analyze (audio only, ≤12 MB)
    S->>G: Audio + response schema (server-side key)
    G-->>S: highlights[] + captions[]
    S-->>B: JSON
    B->>B: Canvas render + MediaRecorder export
```

- 🎥 **The video file never leaves the browser.** Only a small mono audio track is sent for analysis.
- 🔑 **The API key lives on the server** (AI Studio Secrets or `.env`). It is never shipped to the client.
- 🧯 **Consistent errors**: `{ error: { code, message } }`, with no stack traces, and the UI always offers a manual path.

---

## 🚀 Quick start

### Option A: Google AI Studio (zero setup)

1. Open the app in **Google AI Studio → Build**.
2. **Settings → Secrets** → add `GEMINI_API_KEY` → **Apply changes**.
3. Hit preview, drop a clip, done.

### Option B: run locally

```bash
git clone https://github.com/jjs-mpa/Clip_Studio.git
cd Clip_Studio
npm install
cp .env.example .env        # then paste your key into GEMINI_API_KEY
npm run dev                 # → http://localhost:3000
```

> [!TIP]
> Get a free API key from [Google AI Studio](https://aistudio.google.com/apikey). Use a project **without billing** to stay on the free tier.

> [!IMPORTANT]
> Use **Chrome** (or another Chromium browser). In-browser export relies on `canvas.captureStream` + `MediaRecorder`, and MP4 output depends on browser support. Unsupported browsers get a friendly explainer page.

> [!NOTE]
> Want the **"Use sample"** button? Drop a clip you have rights to at `public/sample.mp4`. The button stays hidden until the file exists.

---

## 🎛️ Make it yours

Everything is config-driven. **No magic numbers in components.**

| Want to change… | Edit this |
|---|---|
| Upload limit, output length, canvas size, FPS, bitrate | `src/config/app.config.ts` |
| AI model (`GEMINI_MODEL`) and fallback model | `src/config/app.config.ts` |
| Brand presets (name, badge text, colours, end card) | `src/config/branding.config.ts` |
| Colours, spacing, radius, motion | `src/styles/tokens.css` |
| Any UI text | `src/content/strings.en.ts` |

<details>
<summary><b>➕ Add a new brand preset</b></summary>

<br/>

1. Add colour tokens in `src/styles/tokens.css`:

```css
--brand-teh-accent: #F59E0B;
--brand-teh-tint: rgba(245, 158, 11, 0.25);
--brand-teh-badge: #F59E0B;
--brand-teh-on-badge: #111111;
```

2. Add the preset in `src/config/branding.config.ts` (and its id to `BrandId` in `src/types.ts`):

```ts
'teh-tarik-fm': {
  id: 'teh-tarik-fm',
  name: 'Teh Tarik FM',
  tagline: 'Amber accent, corner badge & 2s end card',
  watermarkText: 'TEH TARIK FM',
  accentColorVar: '--brand-teh-accent',
  hookTintVar: '--brand-teh-tint',
  badgeColorVar: '--brand-teh-badge',
  onBadgeColorVar: '--brand-teh-on-badge',
  endCardCta: 'Listen now',
},
```

3. Add it to `BRAND_PRESET_LIST`. It appears in the header switcher automatically.

</details>

---

## 🧱 Tech stack

| Layer | Tools |
|---|---|
| **Frontend** | React 19 · TypeScript · Vite · Tailwind v4 · lucide-react · Motion |
| **Video** | `<canvas>` compositing · Web Audio (Gain → Compressor) · `MediaRecorder` |
| **Backend** | Express · `@google/genai` · structured JSON output |
| **Design** | Google Stitch screens → design system generated with [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |
| **Built with** | Google AI Studio Build (Gemini 4 Hydrogen) |

<details>
<summary><b>📁 Project structure</b></summary>

```text
Clip_Studio/
├── docs/                    # PRD, DESIGN, ARCHITECTURE, TASKS
├── design/                  # Stitch screen exports (reference only)
├── server.ts                # Express + Vite dev server
├── server/
│   ├── routes/              # /api/health, /api/analyze
│   └── middleware/          # WAV validation, error envelope
└── src/
    ├── config/              # app, branding, routes, breakpoints
    ├── content/             # strings.en.ts (all UI copy)
    ├── styles/              # tokens.css, global.css
    ├── components/
    │   ├── ui/              # Button, Card, Slider, Toast, Skeleton…
    │   └── features/        # Uploader, HighlightList, PreviewCanvas…
    ├── pages/               # Upload, Highlights, Editor, 404, Error, Unsupported
    ├── hooks/               # online status, before-unload, browser support, toast
    └── lib/                 # video, audio (WAV encode), captions, format
```

</details>

<details>
<summary><b>✅ Built-in app quality</b></summary>

- 404 page, global error boundary, unsupported-browser page
- Offline banner (AI pauses, manual editing keeps working)
- Empty / loading / error / success states on every screen
- "Unsaved changes" warning during edits and exports
- Keyboard navigation, visible focus, `prefers-reduced-motion`, 4.5:1 contrast
- Responsive from 375px to 1440px

</details>

---

## 🗺️ Roadmap

- [x] 9:16 render + in-browser export
- [x] AI highlights + BM/EN captions
- [x] Brand presets + end card
- [ ] 💾 Saved team presets & export history (Firestore, metadata only, no video)
- [ ] 📴 Fully offline captions (in-browser Whisper)
- [ ] 🎯 Auto-reframe that follows the active speaker
- [ ] 📚 Batch mode: one episode in, five shorts out
- [ ] 🌏 Chinese and Tamil caption support

---

<div align="center">

### 🏁 Built in a day

Made at the **Gigventure "Vibe Coding with Google AI Studio"** hackathon
<br/>
by [**Joshua**](https://github.com/jjs-mpa) · spun off from a personal Python Shorts pipeline

<sub>Brands shown ("Lepak FM", "Kopi Radio") are fictional. Only process clips you have the rights to.</sub>

**If this saved you an hour of scrubbing, drop a ⭐**

</div>
