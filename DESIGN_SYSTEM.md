# Sarjan ERP — Design System Spec

> Brand-locked design system for `Sarjan-construction-web`, built with **Tailwind CSS v4**, **Plus Jakarta Sans**, **Recharts**, and the **UI/UX Pro Max** guidelines installed at `.agents/skills/ui-ux-pro-max`.

---

## 1. Color Tokens (Brand-Locked)
All semantic colors live in `src/styles/index.css`. Avoid introducing arbitrary hex colors in JSX.

| Role | Light | Dark | Usage |
| :--- | :--- | :--- | :--- |
| **Brand Primary** | `#753CEF` (`--brand-primary`) | `#753CEF` | Primary CTAs, active tabs, focus rings |
| **Brand Secondary** | `#B63CEF` (`--brand-secondary`) | `#B63CEF` | Subtle accents only |
| **Surface / Card** | `#FFFFFF` (`--card`) | `#1C2536` | Cards, tables, filter bars, modals |
| **App Background** | `#FFFFFF` (`--background`) | `#0B1120` | Page canvas |
| **Border** | `border-slate-200/80` | `border-slate-700/60` | Dividers & outer card borders |
| **Success** | `emerald-600` / `emerald-50/70` | `emerald-400` / `emerald-500/10` | Present, Approved, Available, Closed |
| **Warning** | `amber-600` / `amber-50/70` | `amber-400` / `amber-500/10` | Pending, In Progress, Clarifications |
| **Danger** | `rose-600` / `rose-50/70` | `rose-400` / `rose-500/10` | Absent, Critical/High, Overdue, Errors |
| **Info** | `sky-600` / `sky-50/70` | `sky-400` / `sky-500/10` | Half Day, Handed Over, In Transit |

---

## 2. Typography & Numeric Alignment
- **Font:** `Plus Jakarta Sans` (`--font-plus-jakarta`).
- **Tabular Numerals:** Always add `tabular-nums` on **currency (`₹`), dates, durations, KPI numbers, and counters**.
- **Hierarchy:**
  - Page title: `text-xl font-bold text-slate-900 dark:text-white`
  - Card / section heading: `text-sm font-semibold text-slate-800 dark:text-white`
  - Table primary text: `text-[13.5px] font-semibold text-slate-900 dark:text-slate-100`
  - Table metadata / subtitle: `text-[11.5px] text-slate-500 dark:text-slate-400`
  - Codes & IDs (`MCH-00008`, `HAZ-2026-00005`): subtle mono pill `font-mono text-[10.5px] bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400`
- **Acronyms:** Always uppercase domain acronyms in UI labels (`PPE`, `GPS`, `TBT`, `UPI`, `UTR`, `PDF`, `INR`, `LOTO`, `HSE`).

---

## 3. Layout & Anti-Clutter Rules
- **No "box under box":** Outer section card owns the border. Inner rows use `divide-y divide-slate-100` or subtle tinted surfaces (`bg-slate-50/70`) without nested heavy borders.
- **One KPI strip per page:** Never render KPI cards both in a page wrapper and inside a child list panel.
- **Filter bars:** `ListFilterBar` spans full width. Place `RefreshButton` inside `DataTable`'s `headerExtra` slot, never floating beside the filter bar.
- **Dynamic Word Wrap:** Use `min-w-0` + `break-words` / Tailwind v4 `wrap-anywhere` on long dynamic text (descriptions, filenames, remarks, site names). Reserve `truncate` for single-line chrome (breadcrumbs, tabs, pills, buttons).

---

## 4. Tables (`DataTable`)
- Always keep the `Actions` column at the end of the row using `DataTable`'s `actions` prop (`(row) => [...]`).
- Both boolean and function values are supported for `action.hidden`.
- Primary row cell uses a **2-line hierarchy**:
  - **Line 1:** Title (bold dark, subtle hover tint — no raw HTML underline) + subtle mono code pill.
  - **Line 2:** Icon-separated metadata (`MapPin`, `User`, `Camera`, `gap-x-3`) — no double dots.
- Soften visual weight (`opacity-65`) for terminal/closed rows so urgent active rows stand out immediately.
- Default list sort order: **newest first** (`createdAt DESC, id DESC`).

---

## 5. Uploads, Modals & Calendars
- **Uploads:** Always use `DragDropUploader` (`src/components/fields/DragDropUploader.jsx`) with explicit MIME types (`image/jpeg,image/png,image/webp,application/pdf`). Never use raw `<input type="file">`.
- **Modals:** Always include `p-5 sm:p-6` body padding. Avoid `lg:grid-cols-4` inside `size="lg"` / `size="xl"` modals — use a 2×2 grid (`sm:grid-cols-2`) so values never truncate.
- **Attendance Calendars:** Always reuse `EmployeeMonthlyCalendar` (`src/features/attendance/components/EmployeeMonthlyCalendar.jsx`).

---

## 6. Charts (`Recharts`)
- Wrap charts in `<ResponsiveContainer width="100%" height="100%">` inside an explicit-height container (`h-56 w-full`).
- Use muted horizontal gridlines (`strokeOpacity={0.2}`), no axis lines/ticks, rounded bar tips (`radius={[6, 6, 0, 0]}`), and concise tooltips (`formatInr` for currency).
- Always handle empty states explicitly (never render blank axes).

---

## 7. Motion & Interaction (Bounce-Free)
Backed by tokens in `src/styles/index.css`:
- `--motion-enter: 220ms`
- `--motion-exit: 150ms` (exits always shorter than enters)
- `--motion-dropdown: 250ms`
- `--ease-standard: cubic-bezier(0.22, 1, 0.36, 1)` (crisp, bounce-free)
- Use `SlidingTabs` for tab bars, `.motion-row-enter` capped at the first 8 rows (`Math.min(i, 7) * 30ms`), `.motion-popover-enter` for popovers/panels, and respect `prefers-reduced-motion: reduce`.

---

## 8. Accessibility Baseline
- Minimum contrast: **4.5:1** for body text, **3:1** for large text/icons.
- Never use `outline-none` without a visible `focus-visible:ring-*` replacement.
- Every `<img>` requires a meaningful `alt` attribute.
- Mobile tap targets should be **≥ 44×44px** on interactive controls.
