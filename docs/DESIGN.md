# Clip Studio — Design System (Source of Truth)

Generated with UI/UX Pro Max (nextlevelbuilder/ui-ux-pro-max-skill) for "Short Video Editor",
style "Dark Mode (OLED)", then adapted for an app UI and re-coloured to match the Stitch screens (violet on near-black).

**Rule #1: No hardcoded values in components.** Every colour, size, radius, shadow, duration and
z-index comes from the tokens below (CSS variables in `src/styles/tokens.css`). Components only
reference `var(--token)`. If a value is missing, add a token first, then use it.

---

## 1. Tokens (`src/styles/tokens.css`)

```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap');

:root {
  /* Colour — semantic */
  /* Matched to the Stitch screens (violet on near-black) */
  --color-primary: #7C3AED;          /* violet: primary buttons, active step, sliders, selected card */
  --color-on-primary: #FFFFFF;
  --color-secondary: #C4B5FD;        /* soft lavender: caption text, timestamp chips, highlights */
  --color-on-secondary: #1E1B2E;
  --color-accent: #7C3AED;           /* CTA = primary (Choose file, Use this, Download) */
  --color-on-accent: #FFFFFF;
  --color-background: #131118;
  --color-foreground: #F4F4F5;
  --color-card: #1E1C25;
  --color-card-foreground: #F4F4F5;
  --color-muted: #26232F;            /* inputs, chips, slider track */
  --color-muted-foreground: #A1A1AA;
  --color-border: rgba(255, 255, 255, 0.10);
  --color-border-strong: rgba(255, 255, 255, 0.20);
  --color-destructive: #DC2626;
  --color-on-destructive: #FFFFFF;
  --color-success: #22C55E;          /* status dot */
  --color-warning: #D97706;
  --color-ring: #A78BFA;
  --color-overlay: rgba(0, 0, 0, 0.6);

  /* Typography */
  --font-heading: 'Inter', system-ui, sans-serif;
  --font-body: 'Inter', system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, monospace;   /* timestamps */
  --text-xs: 0.75rem;   --text-sm: 0.875rem;  --text-base: 1rem;
  --text-lg: 1.125rem;  --text-xl: 1.25rem;   --text-2xl: 1.5rem;  --text-3xl: 2rem;
  --weight-regular: 400; --weight-medium: 500; --weight-semibold: 600; --weight-bold: 700;
  --leading-tight: 1.25; --leading-normal: 1.5;

  /* Spacing */
  --space-xs: 0.25rem; --space-sm: 0.5rem; --space-md: 1rem;
  --space-lg: 1.5rem;  --space-xl: 2rem;   --space-2xl: 3rem; --space-3xl: 4rem;

  /* Radius */
  --radius-sm: 6px; --radius-md: 8px; --radius-lg: 12px; --radius-xl: 16px; --radius-full: 9999px;

  /* Shadows (dark-tuned) */
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
  --shadow-md: 0 4px 8px rgba(0, 0, 0, 0.35);
  --shadow-lg: 0 10px 20px rgba(0, 0, 0, 0.4);
  --shadow-xl: 0 20px 40px rgba(0, 0, 0, 0.5);
  --shadow-focus: 0 0 0 3px rgba(167, 139, 250, 0.45);

  /* Motion */
  --duration-fast: 150ms; --duration-base: 200ms; --duration-slow: 300ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);

  /* Layers */
  --z-base: 0; --z-dropdown: 100; --z-sticky: 200; --z-overlay: 300; --z-modal: 400; --z-toast: 500;

  /* Layout */
  --header-height: 64px;
  --sidebar-width: 320px;
  --content-max: 1440px;
}

@media (prefers-reduced-motion: reduce) {
  :root { --duration-fast: 0ms; --duration-base: 0ms; --duration-slow: 0ms; }
}
```

Breakpoints (use in media queries / a `breakpoints.ts` constant): 375, 768, 1024, 1440.

---

## 2. Component rules (tokens only)

**Buttons** — variants: `primary` (primary bg, radius `--radius-lg`), `secondary` (card bg, border, white text — e.g. "Use sample", "Re-analyze"),
`ghost`, `destructive`. Sizes sm/md/lg. Radius `--radius-md`, weight semibold.
States: hover (opacity 0.9, no layout shift), active (slight darken), focus-visible (`--shadow-focus`),
disabled (opacity 0.5, `cursor: not-allowed`), loading (spinner + label kept, button disabled).

**Cards** — bg `--color-card`, border `1px solid var(--color-border)`, radius `--radius-lg`,
padding `--space-lg`. Clickable cards: hover border `--color-border-strong`, `cursor: pointer`.

**Inputs / sliders** — bg `--color-muted`, border `--color-border`, radius `--radius-md`,
text `--text-base` (16px min, prevents mobile zoom). Focus: border `--color-ring` + `--shadow-focus`.
Every input has a visible label; errors shown below with `role="alert"`.

**Modals** — overlay `--color-overlay` + blur, panel bg `--color-card` (never white),
radius `--radius-xl`, `--shadow-xl`, max-width 500px, focus trapped, Esc closes.

**Toasts** — bottom-right, `--z-toast`, auto-dismiss 4s (errors stay until closed), `aria-live="polite"`.

**Timestamps** — always `--font-mono`, format `mm:ss`, shown in `--color-secondary` chips on `--color-muted`.

**Stepper** (header) — pill group; active step = primary bg; completed steps clickable to go back;
future steps disabled until reached.

**Selected card** (e.g. top highlight) — border `--color-ring`, 2px.

**Canvas overlays (exported video)** — hook and captions are plain bold text with a dark outline/shadow,
NOT boxed cards and NOT wrapped in quotes. Active caption uses `--color-secondary` or the brand preset colour.

**Icons** — Lucide only. No emojis as icons. Icon-only buttons need `aria-label`.

---

## 3. Required UI states (every screen)

- **Empty**: message + clear next action (e.g. "Drop a clip to start").
- **Loading**: skeletons for content, spinner + text for actions ("Listening to your clip…").
- **Error**: plain-language message + retry action; announced via `role="alert"`.
- **Success**: toast confirmation (e.g. "Export ready").
- **Disabled**: visibly different + tooltip on why.

---

## 4. Accessibility

- Text contrast ≥ 4.5:1; focus-visible on all interactive elements; full keyboard navigation.
- `prefers-reduced-motion` respected (tokens above zero out durations).
- Semantic HTML (header/main/nav/button), one `h1` per page, `alt` on images.

---

## 5. Anti-patterns (do NOT)

- Hardcoded hex/px/ms in components · pure white backgrounds · emojis as icons
- Layout-shifting hover (scale/translate that moves neighbours) · instant state changes
- Invisible focus · horizontal scroll on mobile · content hidden behind the sticky header

---

## 6. Pre-delivery checklist

- [ ] No hardcoded design values outside `tokens.css`
- [ ] All icons from Lucide; no emojis
- [ ] `cursor: pointer` + hover + focus-visible on every clickable element
- [ ] Empty / loading / error / success states present on every screen
- [ ] Contrast 4.5:1; keyboard-only run-through works
- [ ] Responsive at 375 / 768 / 1024 / 1440, no horizontal scroll
- [ ] `prefers-reduced-motion` respected
