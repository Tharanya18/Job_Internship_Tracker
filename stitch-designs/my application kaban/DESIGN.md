---
name: Smart Career Application Tracker
colors:
  surface: '#ffffff'
  surface-dim: '#dadadb'
  surface-bright: '#f9f9fa'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3f4'
  surface-container: '#eeeeef'
  surface-container-high: '#e8e8e9'
  surface-container-highest: '#e2e2e3'
  on-surface: '#1a1c1d'
  on-surface-variant: '#464555'
  inverse-surface: '#2f3132'
  inverse-on-surface: '#f0f1f2'
  outline: '#777587'
  outline-variant: '#c7c4d8'
  surface-tint: '#4d44e3'
  primary: '#3525cd'
  on-primary: '#ffffff'
  primary-container: '#4f46e5'
  on-primary-container: '#dad7ff'
  inverse-primary: '#c3c0ff'
  secondary: '#4648d4'
  on-secondary: '#ffffff'
  secondary-container: '#6063ee'
  on-secondary-container: '#fffbff'
  tertiary: '#7e3000'
  on-tertiary: '#ffffff'
  tertiary-container: '#a44100'
  on-tertiary-container: '#ffd2be'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e2dfff'
  primary-fixed-dim: '#c3c0ff'
  on-primary-fixed: '#0f0069'
  on-primary-fixed-variant: '#3323cc'
  secondary-fixed: '#e1e0ff'
  secondary-fixed-dim: '#c0c1ff'
  on-secondary-fixed: '#07006c'
  on-secondary-fixed-variant: '#2f2ebe'
  tertiary-fixed: '#ffdbcc'
  tertiary-fixed-dim: '#ffb695'
  on-tertiary-fixed: '#351000'
  on-tertiary-fixed-variant: '#7b2f00'
  background: '#f9f9fa'
  on-background: '#1a1c1d'
  surface-variant: '#e2e2e3'
  canvas: '#f4f4f5'
  ink: '#18181b'
  muted: '#71717a'
  subtle: '#a1a1aa'
  line: '#e4e4e7'
  brand-50: '#eef2ff'
  brand-100: '#e0e7ff'
  brand-200: '#c7d2fe'
  brand-500: '#6366f1'
  brand-600: '#4f46e5'
  brand-700: '#4338ca'
  brand-900: '#312e81'
  status-saved: '#71717a'
  status-applied: '#2563eb'
  status-assessment: '#7c3aed'
  status-interview: '#d97706'
  status-offer: '#059669'
  status-rejected: '#e11d48'
  status-withdrawn: '#a1a1aa'
typography:
  text-display:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 1.75rem
    fontWeight: '700'
    lineHeight: 2.125rem
    letterSpacing: -0.03em
  text-title:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 1.25rem
    fontWeight: '600'
    lineHeight: 1.75rem
    letterSpacing: -0.02em
  text-body:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 0.875rem
    fontWeight: '400'
    lineHeight: 1.25rem
  text-body-medium:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 0.875rem
    fontWeight: '500'
    lineHeight: 1.25rem
  text-caption:
    fontFamily: Inter, system-ui, sans-serif
    fontSize: 0.75rem
    fontWeight: '500'
    lineHeight: 1rem
    letterSpacing: 0.05em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.5rem
  margin: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system embodies a **Minimalism** approach combined with modern SaaS aesthetics, taking cues from tools like Linear, Attio, and Notion. The brand personality is professional, highly organized, trustworthy, and efficient. It is tailored for university students and early-career engineers managing high volumes of job and internship applications. The UI evokes a sense of calm control, clarity, and precision, eliminating clutter to help users focus on career progression.

### Core Principles
- **Crisp High-Contrast Surfaces:** Pure white cards and containers set against an ultra-subtle zinc canvas background.
- **Refined Hairlines:** Precise 1px borders and dividers that structure information without visual heaviness.
- **Restrained Brand Accents:** Strategic use of indigo and semantic stage colors to guide attention precisely where needed.

## Colors

The color system is anchored by semantic surface and text tokens designed for exceptional readability in light mode. Neutral zinc tones provide a clean backdrop, while a sophisticated indigo palette serves as the primary brand accent. Semantic status colors are meticulously mapped to application pipeline stages to provide instant visual feedback across tables, kanban boards, and badges.

### Usage Guidelines
- Use `canvas` (`#f4f4f5`) exclusively for the outer page background.
- Use `surface` (`#ffffff`) for all contained elements such as cards, modals, tables, and dropdowns.
- Apply `ink` (`#18181b`) for primary headings and active body text, reserving `muted` and `subtle` variants for secondary labels, metadata, and placeholders.
- Maintain strict adherence to semantic stage colors for application statuses to ensure pipeline consistency.

## Typography

Typography is systematic and restrained, built entirely on the Inter font family. It relies on precise variations in weight and tight tracking on headings to create a modern, high-density dashboard experience.

### Hierarchy Rules
- **Display (`text-display`):** Reserved for primary page titles and high-impact headers.
- **Title (`text-title`):** Used for section headings, modal titles, and card headers.
- **Body (`text-sm`):** Standard font size for all table data, form inputs, and general reading copy.
- **Caption / Meta (`text-xs`):** Uppercase with wide tracking (`tracking-wider`) for table column headers, field micro-labels, and status tags.

## Layout & Spacing

The layout follows a structured **fixed grid** system contained within a max-w-7xl canvas (`1440px` max width), adapting fluidly across desktop, tablet (`768px`), and mobile (`375px`) viewports. Spacing is governed by a consistent 4px/8px rhythm that maintains high information density without feeling cramped.

### Responsive Behavior
- **Desktop:** Full multi-column dashboard layouts, side-by-side kanban boards, and expansive data tables.
- **Tablet:** Collapsed sidebar navigation, stacked metric cards, and scrollable table views.
- **Mobile:** Single-column stacked flows, full-width modal dialogs, and touch-optimized tap targets (minimum 44px).

## Elevation & Depth

Visual hierarchy is achieved through a combination of **low-contrast outlines** and **subtle ambient shadows**, avoiding heavy skeuomorphism in favor of a clean, layered surface model.

### Guidelines
- **Hairline Borders (`border-line`):** Primary mechanism for delineating cards, table rows, and structural containers.
- **Card Shadow (`shadow-card`):** `0 1px 2px rgb(24 24 27 / 0.05), 0 1px 1px rgb(24 24 27 / 0.04)` applied to interactive cards, KPI widgets, and table wrappers to lift them gently from the canvas.
- **Overlay Shadow (`shadow-overlay`):** `0 20px 40px -12px rgb(24 24 27 / 0.18), 0 8px 16px -8px rgb(24 24 27 / 0.12)` reserved strictly for floating modals, dropdown menus, and toast notifications.

## Shapes

The shape language uses refined, slightly soft rounded corners that balance professional utility with modern software warmth. 

### Border Radius Tokens
- **Controls (`rounded-control` / `10px`):** Applied to interactive elements such as buttons, inputs, selects, and textareas.
- **Cards (`rounded-card` / `16px`):** Applied to content cards, panels, and table containers.
- **Modals (`rounded-modal` / `20px`):** Applied to dialog boxes and overlay sheets.
- **Pills (`rounded-full`):** Applied exclusively to status badges, filter chips, and user avatar indicators.

## Components

All UI components must adhere strictly to the design tokens, color variables, and typography scales defined in this system.

### Buttons
- **Variants:** `primary` (brand-600 background with white text, hover on brand-700), `secondary`, `outline`, `ghost`, and `danger`.
- **States:** Include clear focus rings (`ring-2 ring-brand-600 ring-offset-2`) and support built-in loading spinners.

### Input Fields & Controls
- **Inputs, Selects, Textareas:** Styled with `rounded-control`, `border-line` borders, and `bg-surface`. Focus states must trigger an indigo border and ring highlight without shifting layout.
- **Checkboxes & Radios:** Clean geometric shapes with brand-colored active states and clear focus indicators.

### Cards & Containers
- **Card:** Compound components utilizing `rounded-card`, `bg-surface`, `border-line`, and `shadow-card`. Clean padding with distinct header and content separation.

### Badges & Status Indicators
- **StatusBadge:** Combines a semantic status dot with soft background tints (`bg-*-50 text-*-700`) corresponding directly to pipeline stages (`Saved`, `Applied`, `Assessment`, `Interview`, `Offer`, `Rejected`, `Withdrawn`).

### Feedback & Overlays
- **Modals & ConfirmDialogs:** Portal-rendered with background backdrop blur/dimming, equipped with escape-key listeners, focus traps, and smooth entry animations.
- **Toasts:** Subtle upward slide and fade (`150ms ease-out`), respecting reduced-motion preferences.