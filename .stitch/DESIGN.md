# Smart Career Application Tracker — Design System & UI Architecture

> Extracted from the live React 18 + TypeScript + Vite + Tailwind CSS 3 frontend (`frontend/src`) for Google Stitch redesign handoff.
> Reflects both the **Phase 1 Design Foundation** tokens (`tailwind.config.js`, `index.css`, `components/ui/*`) and the **current screen layouts** awaiting visual upgrade.

---

## 1. Product Identity & Aesthetic Direction

* **Product Name:** Smart Career Application Tracker (`Application Manager`)
* **Target Audience:** University students & early-career engineers managing 50–100+ job/internship applications per cycle.
* **Design North Star:** Linear, Attio, Notion — crisp high-contrast neutral surfaces, refined 1px hairlines, restrained indigo brand accents, semantic stage indicators, and zero clutter.
* **Mode:** Light mode (`color-scheme: light`).
* **Responsive Targets:** Desktop (`1440px` max-w-7xl container), Tablet (`768px`), Mobile (`375px`).

---

## 2. Color Tokens (CSS Variables & Tailwind Theme)

Defined in `frontend/src/index.css` and `frontend/tailwind.config.js`:

### Semantic Surface & Text Tokens
| Token | CSS Variable / RGB | Hex Equivalent | Usage |
| :--- | :--- | :--- | :--- |
| `bg-canvas` | `--color-canvas: 244 244 245` | `#f4f4f5` (zinc-100) | Page canvas background |
| `bg-surface` | `--color-surface: 255 255 255` | `#ffffff` | Cards, modals, tables, popovers, inputs |
| `text-ink` | `--color-ink: 24 24 27` | `#18181b` (zinc-900) | Primary headings, active body copy |
| `text-muted` | `--color-muted: 113 113 122` | `#71717a` (zinc-500) | Secondary labels, subtitles, table meta |
| `text-subtle` | `--color-subtle: 161 161 170` | `#a1a1aa` (zinc-400) | Placeholders, muted icons |
| `border-line` | `--color-line: 228 228 231` | `#e4e4e7` (zinc-200) | Hairline borders, dividers, card outlines |

### Brand Accent Scale (`brand-*`)
| Token | Hex | Role |
| :--- | :--- | :--- |
| `brand-50` | `#eef2ff` | Active nav pill, subtle badge fill |
| `brand-100` | `#e0e7ff` | Hover tint, soft icon backing |
| `brand-200` | `#c7d2fe` | Accent borders |
| `brand-500` | `#6366f1` | Charts, secondary highlights |
| `brand-600` | `#4f46e5` | Primary CTA buttons, focus rings, active brand mark |
| `brand-700` | `#4338ca` | Primary button hover, active link text |
| `brand-900` | `#312e81` | Dark gradient accent surfaces |

### Application Stage Colors (`status-*` & `src/lib/statusStyles.ts`)
| Status Enum | Label | Dot Color | Badge Background & Text |
| :--- | :--- | :--- | :--- |
| `SAVED` | Saved | `#71717a` (`bg-status-saved`) | `bg-zinc-100 text-zinc-700` |
| `APPLIED` | Applied | `#2563eb` (`bg-status-applied`) | `bg-blue-50 text-blue-700` |
| `ONLINE_ASSESSMENT` | Assessment | `#7c3aed` (`bg-status-assessment`) | `bg-violet-50 text-violet-700` |
| `INTERVIEW` | Interview | `#d97706` (`bg-status-interview`) | `bg-amber-50 text-amber-800` |
| `OFFER` | Offer | `#059669` (`bg-status-offer`) | `bg-emerald-50 text-emerald-800` |
| `REJECTED` | Rejected | `#e11d48` (`bg-status-rejected`) | `bg-rose-50 text-rose-700` |
| `WITHDRAWN` | Withdrawn | `#a1a1aa` (`bg-status-withdrawn`) | `bg-zinc-100 text-zinc-600` |

### Legacy Colors Still Present on Unrefactored Pages (Target for Stitch Cleanup)
* Unrefactored pages currently mix `bg-gray-50` / `bg-slate-50` / `border-slate-200` / `border-gray-200` with `bg-canvas` / `border-line`. Redesign should unify everything onto semantic tokens (`canvas`, `surface`, `ink`, `muted`, `line`, `brand-*`).

---

## 3. Typography & Hierarchy

* **Font Family:** `Inter, system-ui, Segoe UI, Helvetica, Arial, sans-serif` (Google Fonts `Inter: 400, 500, 600, 700` preconnected in `index.html`).
* **Type Scale:**
  * `text-display`: `1.75rem` (`28px`), line-height `2.125rem`, letter-spacing `-0.03em`, weight `700` (Page titles).
  * `text-title`: `1.25rem` (`20px`), line-height `1.75rem`, letter-spacing `-0.02em`, weight `600` (Section headings).
  * Body / Table: `0.875rem` (`14px`, `text-sm`), weight `400`–`500`.
  * Captions / Meta / Table Headers: `0.75rem` (`12px`, `text-xs`), uppercase tracking-wider for table headers and field micro-labels.

---

## 4. Radii, Spacing & Elevation

* **Container Grid:** `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8` inside `Layout.tsx`.
* **Border Radii (`tailwind.config.js`):**
  * `rounded-control`: `0.625rem` (`10px`) — buttons, inputs, selects, textareas.
  * `rounded-card`: `1rem` (`16px`) — cards, panels, tables.
  * `rounded-modal`: `1.25rem` (`20px`) — modal dialogs.
  * `rounded-full` — status pills, avatar badges, filter chips.
* **Shadows (`tailwind.config.js`):**
  * `shadow-card`: `0 1px 2px rgb(24 24 27 / 0.05), 0 1px 1px rgb(24 24 27 / 0.04)`
  * `shadow-overlay`: `0 20px 40px -12px rgb(24 24 27 / 0.18), 0 8px 16px -8px rgb(24 24 27 / 0.12)`
* **Motion & Accessibility:**
  * `focus-visible`: `outline-none ring-2 ring-brand-600 ring-offset-2 ring-offset-surface`.
  * `toast-in`: `150ms ease-out` upward slide + fade; respects `@media (prefers-reduced-motion: reduce)`.

---

## 5. Component Inventory

### Phase 1 Reusable UI Primitives (`frontend/src/components/ui/`)
* `Button`: Variants `primary | secondary | outline | ghost | danger`; sizes `sm | md | lg`; built-in `loading` spinner.
* `Input`, `Select`, `Textarea`: Forward-ref inputs with `label`, `hint`, `error`, `aria-invalid`, plus `leftIcon` / `rightIcon` on `Input`.
* `Badge`: Variants `neutral | brand | success | warning | danger | outline` OR domain `status` prop with status dot.
* `Card`: Compound slots (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`).
* `Modal` & `ConfirmDialog`: Portal-rendered (`document.body`), ESC close, focus trap, scroll lock, `sm | md | lg` widths.
* `EmptyState`, `Skeleton`, `Spinner`, `PageSpinner`, `PageHeader`, `ToastProvider` / `useToast`.

### Existing Feature Components (`frontend/src/components/`)
* **Navigation Shell:**
  * `Navbar`: Sticky 64px top bar with Brand logo (`Briefcase` icon + `Smart Career Tracker / Application Manager`), 4 primary links (`Dashboard`, `Applications`, `Reminders`, `Analytics`), `NotificationPopover` bell with unread pulse badge, user initial pill, Sign Out icon button.
  * `Layout`: Outer flex column wrapper (`bg-canvas text-ink`) + `<Navbar />` + `<main max-w-7xl>`.
* **Dashboard Widgets:**
  * `OverviewCard`: KPI stat cards (`Total Applications`, `In Progress`, `Interviews Scheduled`, `Offers Received`).
  * `ApproachingDeadlines`: Urgency list (`Overdue`, `Due Today`, `Due Tomorrow`, `Due in N days`) with interactive `StatusBadge`.
* **Applications Components:**
  * `StatusBadge`: Portal-positioned interactive stage switcher dropdown (`SAVED`..`WITHDRAWN`).
  * `QuickAddModal`: Dual-tab modal (`Manual Entry` + `AI Smart Fill` with sample job posting chips and Gemini/heuristic parsing).
  * `StatusTransitionModal`: Modal for updating stage + audit log notes + optional email reference.
  * `DeleteConfirmModal`: Predefined/custom deletion reason confirmation modal.
  * `AiFollowUpModal`: Tone selector (`FORMAL`, `ENTHUSIASTIC`, `CASUAL`), optional context notes, AI-generated subject/body + Copy & `mailto:` actions.
* **Reminders Components:**
  * `CreateReminderModal`: Reminder title, type (`DEADLINE`, `ASSESSMENT`, `INTERVIEW`, `FOLLOW_UP`, `CUSTOM`), optional linked application, local date/time picker, notes.

---

## 6. Application Routes & Screen Map (`frontend/src/App.tsx`)

| Screen | Route | Auth | Core Interactive Controls to Preserve |
| :--- | :--- | :--- | :--- |
| **Login** | `/login` | Public | Email, Password, Session Expired banner (`?expired=true`), Error alert, Submit button, Link to `/register` |
| **Register** | `/register` | Public | Name, Email, Password + live 4-rule strength checklist, Field error display, Submit button, Link to `/login` |
| **Dashboard** | `/` & `/dashboard` | Protected | Header actions (`Load Demo Portfolio`, `Kanban Board`, `+ Quick Add`), 4 KPI `OverviewCard`s, `ApproachingDeadlines`, Dark `Conversion Insights` hub card, `Recent Applications` table with interactive `StatusBadge` |
| **Applications (Table)** | `/applications` | Protected | View toggle (`Table` / `Board`), `+ Add Application`, Search input (`company, role, location`), Status filter, Job Type filter, Table with interactive `StatusBadge`, external link, stage modal trigger, details link, delete modal trigger |
| **Applications (Kanban)** | `/applications` (Board mode) | Protected | 6 horizontal status columns (`Saved`, `Applied`, `Assessment`, `Interview`, `Offer`, `Rejected`), item counts, draggable/actionable cards with inline `StatusBadge`, stage modal trigger, delete trigger |
| **Application Details** | `/applications/:id` | Protected | Back breadcrumb, `AI Email Drafter`, `Update Stage`, `Delete`, Hero header with interactive `StatusBadge`, metadata grid (`Job Type`, `Location`, `Applied Date`, `Deadline`), Job URL & Notes, Append-only Audit History timeline, Linked Reminders section + `+ Add Reminder` |
| **Reminders** | `/reminders` | Protected | `+ New Reminder`, Filter tabs (`Upcoming`, `Completed`, `All`), Type filter chips (`DEADLINE`, `ASSESSMENT`, `INTERVIEW`, `FOLLOW_UP`, `CUSTOM`), Urgency badges (`Overdue`, `Due Soon`, `Completed`), Check/complete toggle, linked application link, delete button |
| **Analytics** | `/analytics` | Protected | 4-Stage Conversion Funnel (`Applied -> OA -> Interview -> Offer`), Recharts Pie/Donut Chart (Status Distribution), Recharts Area Chart (6-Month Submission Trend) |

---

## 7. Non-Negotiable Constraints for Redesign

1. **Preserve every route, form field, filter, modal, chart, and interactive control listed in Section 6.**
2. **Do not alter backend contracts** (`auth-service`, `career-tracker-service`, `services/api.ts`, `services/authService.ts`, `services/trackerService.ts`, `context/AuthContext.tsx`, `types/index.ts`).
3. **Charts must remain compatible with `Recharts`** (`PieChart` + `AreaChart` in `Analytics.tsx`).
4. **Icons should map cleanly to `lucide-react`.**
