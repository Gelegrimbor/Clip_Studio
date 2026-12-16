<div align="center">

<img src="docs/readme/banner.svg" alt="Clip Studio — turn studio talk into 9:16 shorts" width="100%"/>

<br/>

### Turn a long podcast clip into a ready-to-post vertical video, in minutes.

<!-- 🔗 Paste your published link below once it's live -->
**[▶️ Try Clip Studio](https://clip-studio-jjs.ai.studio)** &nbsp;·&nbsp; [Who it's for](#-who-its-for) &nbsp;·&nbsp; [The problem](#-the-problem) &nbsp;·&nbsp; [How to use it](#-how-to-use-it) &nbsp;·&nbsp; [FAQ](#-faq)

![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_AI-7C3AED?style=flat-square&logo=googlegemini&logoColor=white)
![Built in a day](https://img.shields.io/badge/built_in-1_day-C4B5FD?style=flat-square)

</div>

---

## 👋 Who it's for

Clip Studio is for **anyone who makes short videos out of longer talk videos**:

- 🎙️ **Radio stations and podcast studios.** Your social media team turns show and podcast moments into TikToks, Reels and Shorts.
- 📱 **Content creators.** You record long chats or livestreams and want bite-size clips.
- 🧑‍💼 **Anyone on a small team.** You don't have a video editor, but you still need to post.

**You don't need any editing skills.** If you can upload a file and click a button, you can use it.

---

## 😩 The problem

<img src="docs/readme/before-after.svg" alt="Before: lots of tools and manual work. After: one tab, three steps." width="100%"/>

Your best moments are buried inside long videos. To turn one into a short, someone has to:

1. **Watch the whole thing** to find the good part
2. **Cut it out** by hand
3. **Type every caption** word by word
4. **Re-frame it** from wide (16:9) to tall (9:16) without cutting people's heads off
5. **Add the logo** and export, often switching between 3 or more apps

It's slow and repetitive, so lots of great moments never get posted.

**Clip Studio does the boring parts for you.** The AI listens, suggests the best moments and writes the captions. You check, tweak and export.

---

## 🎬 How to use it

<img src="docs/readme/user-flow.svg" alt="Upload a clip, AI listens, pick a moment, polish it, export and post." width="100%"/>

### Step 1: Upload your clip
Open Clip Studio in **Google Chrome** and drag in your video (MP4, MOV or WebM, up to **5 minutes**). Wide videos from a studio camera work best.

### Step 2: Let the AI listen
Click **Find AI highlights**. In about a minute, it suggests **3–5 short moments** (15–60 seconds each). Each comes with a catchy title (the "hook") and a reason why it works.

> 💡 AI busy or not working? Click **Skip to editor** and do it yourself. Everything else still works.

### Step 3: Pick a moment
Click any suggestion to preview it. Found the one you like? Click **Use this**.

### Step 4: Polish it
Your clip is now tall and phone-ready. Make it yours:

| Tool | What it does |
|---|---|
| ✂️ **Trim** | Change where the clip starts and ends |
| 🎯 **Crop & zoom** | Slide to keep the speaker in frame |
| 🪝 **Hook** | The big title at the top that makes people stop scrolling |
| 💬 **Captions** | Fix any word, change timing, pick a style (Bold Pop, Karaoke, Minimal, Boxed) |
| 🎥 **Motion** | Add a slow zoom or punch-in for energy |
| 🏷️ **Brand** | Add your logo, colours and a "Listen now" ending |
| 📐 **Size** | 9:16 (TikTok/Reels/Shorts), 1:1 or 4:5 (Instagram feed) |
| ✍️ **Post copy** | AI writes a caption and 5 hashtags you can copy |

### Step 5: Export and post
Click **Export**. Leave the tab open while it records, which takes as long as the clip itself. Then click **Download** and post it anywhere.

---

## 🔒 Is my video safe?

**Yes. Your video never leaves your computer.**

- The video is cut, framed and exported **right inside your browser**.
- Only the **sound** is sent to the AI so it can listen for good moments and write captions.
- No accounts, no passwords. Projects you save keep your *edits* only, never the video file.

> ⚠️ Only upload clips you have the rights to use.

---

## ❓ FAQ

<details>
<summary><b>Does it cost anything?</b></summary>
<br/>
Free to use. The live demo runs on a small, capped AI budget with per-user limits. If the AI limit is reached, AI suggestions pause, but you can still edit and export manually.
</details>

<details>
<summary><b>Which browser should I use?</b></summary>
<br/>
<b>Google Chrome</b> (or Edge/Brave) on a laptop or desktop. Other browsers may not support exporting video. If yours doesn't, the app will tell you.
</details>

<details>
<summary><b>My video downloaded as .webm, not .mp4. Why?</b></summary>
<br/>
Some browsers can only record WebM. TikTok and YouTube accept it, but if an app doesn't, convert it with any free online converter.
</details>

<details>
<summary><b>The captions are slightly off. How do I fix them?</b></summary>
<br/>
Use the <b>-1s / +1s</b> timing buttons in the Captions tab to shift them all at once, or edit any single line.
</details>

<details>
<summary><b>Does it understand Bahasa Malaysia?</b></summary>
<br/>
Yes. Captions keep the mix of BM and English exactly as people speak, <i>"bro, traffic dekat Federal teruk gila"</i> included.
</details>

<details>
<summary><b>What kind of clips work best?</b></summary>
<br/>
People talking: podcasts, radio shows, interviews, panel chats. The AI listens to the speech, so clips with only music or game sounds won't get good suggestions.
</details>

---

## 🛠️ For developers

<details>
<summary><b>Run it on your computer</b></summary>

<br/>

You need [Node.js](https://nodejs.org) (LTS) and a free [Gemini API key](https://aistudio.google.com/apikey).

```bash
git clone https://github.com/Gelegrimbor/Clip_Studio.git
cd Clip_Studio
npm install
cp .env.example .env      # paste your key into GEMINI_API_KEY
npm run dev               # open http://localhost:3000 in Chrome
```

Or open it in **Google AI Studio → Build**, add `GEMINI_API_KEY` under **Settings → Secrets**, and hit preview.

</details>

<details>
<summary><b>How it's built</b></summary>

<br/>

```mermaid
sequenceDiagram
    participant B as 🖥️ Browser
    participant S as ⚙️ Server
    participant G as ✦ Gemini
    Note over B: Video stays here
    B->>B: Extract audio (mono 16kHz WAV)
    B->>S: POST /api/analyze (audio only)
    S->>G: Audio + schema (server-side key)
    G-->>S: highlights, captions, post copy
    S-->>B: JSON
    B->>B: Canvas render + MediaRecorder export
```

| Layer | Tools |
|---|---|
| Frontend | React · TypeScript · Vite · Tailwind · lucide-react |
| Video | `<canvas>` · Web Audio · `MediaRecorder` (all in-browser) |
| Backend | Express · `@google/genai` |
| Saved projects (optional) | Firebase anonymous auth + Firestore, edits only, never video |
| Design | Google Stitch → design system via [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |

</details>

<details>
<summary><b>Customise it (no hardcoded values)</b></summary>

<br/>

| Change… | Edit |
|---|---|
| Limits, canvas size, AI model, cloud save on/off | `src/config/app.config.ts` |
| Brand presets | `src/config/branding.config.ts` |
| Colours, spacing, motion | `src/styles/tokens.css` |
| Any text on screen | `src/content/strings.en.ts` |

Full docs: [`docs/PRD.md`](docs/PRD.md) · [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/DESIGN.md`](docs/DESIGN.md)

</details>

---

## 🗺️ What's next

- [x] Tall video export, AI highlights, BM/EN captions
- [x] Caption styles, motion presets, brand presets, post copy
- [ ] 📚 Batch mode: one episode in, five shorts out
- [ ] 🎯 Auto-follow the person who's speaking
- [ ] 📴 Captions that work fully offline
- [ ] 🌏 Chinese and Tamil captions

---

<div align="center">

**Built in a day** at the Gigventure *Vibe Coding with Google AI Studio* hackathon
<br/>
by [Joshua](https://github.com/Gelegrimbor)

<sub>Brand names in the demo ("Lepak FM", "Kopi Radio") are made up.</sub>

⭐ **If this saved you an hour of scrubbing, give it a star!**

</div>
