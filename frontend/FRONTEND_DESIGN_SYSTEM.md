# Smart Canteen — Frontend Design System

**Phase:** 9 — Design system implementation (built on the Phase 8 blueprint)
**Status:** Tokens, role theming, component a11y, and tests are implemented.
Page-level visual sweep is the remaining work (see §14.1).

**Stack:** React 19 + Vite 6 + JavaScript (no TypeScript, no Tailwind, no CSS
framework). Styling is a single global stylesheet (`src/index.css`) with
hand-written utility/class conventions and plain CSS variables.

**Repository:** `demasfirjatulloh/Proyek_akhir_sm1`
**Branch:** `animate` (based on `phase7b-stabilization`)

---

## 1. Design principles

1. **One product, three identities.** All three roles share typography, spacing,
   radius, shadow, component behavior, and navigation structure. Only the color
   role (primary / surface / accent) changes per role.
2. **Lightweight over decorative.** Dense campus utility UI. Restraint, clear
   hierarchy, no ornament that competes with order status.
3. **Status is the message.** The most important pixel on any order screen is the
   status. Copy must be state-specific and never generic.
4. **Motion explains, it does not decorate.** Motion is limited to 150–320 ms
   feedback, state transitions, and list entry. Nothing blocks input or
   auto-plays more than once.
5. **Accessible by default.** WCAG AA contrast (4.5:1 normal text, 3:1 large text
   and UI boundaries), keyboard operability, visible focus, and
   `prefers-reduced-motion` support.
6. **Tokens first, values second.** Components reference variables. A palette
   change is a token change, never a component edit.

---

## 2. Role identity

| Role | Name | Primary | Surface | Accent | Text-safe primary |
| --- | --- | --- | --- | --- | --- |
| Student | Campus Citrus | `#F07836` | `#FFF4E8` | `#263D32` | `#B85117` |
| Merchant | Ocean Commerce | `#236B91` | `#EFF6FA` | `#E6A15A` | `#236B91` |
| Admin | Royal Indigo | `#5146A5` | `#F4F3FA` | `#D6A85F` | `#5146A5` |

Measured contrast (WCAG relative luminance, computed, not estimated):

| Combination | Ratio | Verdict |
| --- | --- | --- |
| Student surface `#FFF4E8` / body `#1F2937` | 13.53:1 | AA pass |
| Merchant surface `#EFF6FA` / body `#1F2937` | 13.44:1 | AA pass |
| Admin surface `#F4F3FA` / body `#1F2937` | 13.31:1 | AA pass |
| Merchant primary `#236B91` / white text | 5.86:1 | AA pass |
| Admin primary `#5146A5` / white text | 7.58:1 | AA pass |
| Student primary `#F07836` / white text | **2.82:1** | **Fail** |
| Student primary `#F07836` / accent `#263D32` | 4.15:1 | AA pass only for large text |
| Student strong `#B85117` / white text | 4.97:1 | AA pass |

**Consequence:** Student primary `#F07836` is a **fill and boundary** color, not a
label color. Buttons and text on it must use `#B85117` with white text, or use
`#263D32` on large display type only. Merchant and Admin primaries can carry
white labels directly. This single rule prevents the most likely accessibility
regression when the three palettes are wired in.

Accent colors are used for highlights, tags, and icon treatment. They are never
used as a text background with low-contrast text on top.

---

## 3. Color tokens

### 3.1 Base neutrals (shared)

```css
:root {
  --bg: #f5f7fb;
  --surface: #ffffff;
  --surface-soft: #f8fafc;
  --surface-muted: #eef2f7;

  --text: #0f172a;
  --text-soft: #334155;
  --muted: #475569;

  --border: #e2e8f0;
  --border-strong: #cbd5e1;

  --danger: #dc2626;
  --danger-soft: #fef2f2;
  --warning: #b45309;
  --warning-soft: #fffbeb;
  --success: #047857;
  --success-soft: #ecfdf5;
  --info: #1d4ed8;
  --info-soft: #eff6ff;
}
```

Current `:root` already defines `--primary`, `--primary-dark`, `--primary-soft`,
`--accent`, `--danger`, `--warning`, `--success`, `--info`, radius, shadow, and
sidebar width. The neutral set above should be treated as the target baseline;
values not listed are intentional refinements, not rewrites.

### 3.2 Role-scoped tokens (target, applied via `data-role` or route class)

```css
:root,
[data-role="student"] {
  --primary: #f07836;
  --primary-strong: #b85117; /* white-label safe */
  --primary-dark: #b85117;   /* hover/pressed */
  --primary-soft: #ffe3cf;
  --accent: #263d32;
  --accent-soft: #dcebe4;
  --surface: #fff4e8;
  --surface-role: #fffaf4;
}

[data-role="merchant"] {
  --primary: #236b91;
  --primary-strong: #236b91;
  --primary-dark: #1b5473;
  --primary-soft: #d8e9f1;
  --accent: #e6a15a;
  --accent-soft: #f8e8d3;
  --surface: #eff6fa;
  --surface-role: #fafcfe;
}

[data-role="admin"] {
  --primary: #5146a5;
  --primary-strong: #5146a5;
  --primary-dark: #41398a;
  --primary-soft: #e4e1f3;
  --accent: #d6a85f;
  --accent-soft: #f6ecd7;
  --surface: #f4f3fa;
  --surface-role: #fbfaff;
}
```

Rules:

- `--primary-*` is the interactive color (buttons, focus, active nav).
- `--primary` may be a lighter tint than `--primary-strong`; never invert them
  without checking contrast.
- `--accent` is decorative/emphasis, not the sole carrier of meaning.
- Role is set by the authenticated session, not by URL guessing, and mirrored to
  `document.documentElement.dataset.role` so CSS and the rest of the app agree.

### 3.3 Status tones (shared across roles)

| Token | Use | Suggested value |
| --- | --- | --- |
| `--tone-success` | completed, paid | text `#047857`, bg `#ecfdf5`, border `#a7f3d0` |
| `--tone-warning` | pending payment, preparing | text `#b45309`, bg `#fffbeb`, border `#fde68a` |
| `--tone-info` | accepted, paid processing | text `#1d4ed8`, bg `#eff6ff`, border `#bfdbfe` |
| `--tone-danger` | cancelled, failed | text `#dc2626`, bg `#fef2f2`, border `#fecaca` |
| `--tone-neutral` | unknown/legacy status | text `#475569`, bg `#f1f5f9`, border `#e2e8f0` |

Status colors must never be the only indicator: every badge keeps a text label
and an icon-or-shape cue. This matters for color-blind users and for the
`PENDING_PAYMENT` vs `PAID` distinction in order history.

---

## 4. Typography

**Current finding:** `font-family` references `Inter`, but no webfont is loaded
in `index.html` or via `@font-face`/`@import`. The app therefore renders on the
system stack (`Segoe UI`, `system-ui`, …) and metrics shift between Windows,
macOS, and Linux. This is a known gap, not a Phase 8 change.

**Target:** one sans-serif family for all roles, self-hosted (no third-party
font request in production), loaded through `@fontsource` or an explicit
`woff2` + `font-display: swap`.

Suggested family scale:

| Token | Size / line-height | Weight | Use |
| --- | --- | --- | --- |
| `--text-xs` | 11.5 / 1.4 | 600 | meta, timestamps, badges |
| `--text-sm` | 13 / 1.45 | 400–600 | body dense, buttons |
| `--text-md` | 15 / 1.5 | 400–600 | default body |
| `--text-lg` | 18 / 1.4 | 600 | card titles, section heads |
| `--text-xl` | 22 / 1.3 | 700 | page titles |
| `--text-2xl` | 28 / 1.2 | 700 | dashboard numbers/hero |

Rules:

- Maximum two weights per surface in a given view (400 + 600/700) to keep it
  light and legible.
- Numerals in money and counts use `font-variant-numeric: tabular-nums`.
- Line length capped at ~72 characters for prose; form labels stay left-aligned.
- Do not go below 11.5 px for any text; 10.5 px currently appears only for
  secondary metadata and should be treated as the floor.

---

## 5. Spacing scale

Base **4 px**, with a few 2px steps for optical tightening.

| Token | Value | Typical use |
| --- | --- | --- |
| `--space-0` | 0 | reset |
| `--space-1` | 4px | icon-to-label gap |
| `--space-2` | 8px | tight grouping |
| `--space-3` | 12px | compact rows |
| `--space-4` | 16px | default component gap |
| `--space-5` | 20px | form block gap |
| `--space-6` | 24px | card padding (mobile) |
| `--space-7` | 32px | card padding (desktop) |
| `--space-8` | 40px | section gap |
| `--space-9` | 48px | page section gap |

Layout: page horizontal padding 16px mobile / 24px desktop; content max-width
~1120px for dashboards, ~720px for reading surfaces. Sidebar 248px (current
`--sidebar-width`), collapsing to a 64px icon rail below 1024px or into a
drawer below 768px.

---

## 6. Border radius

| Token | Value | Use |
| --- | --- | --- |
| `--radius-sm` | 10px | inputs, small chips, demo buttons |
| `--radius` | 14px | default cards, buttons, badges |
| `--radius-lg` | 18px | modals, large panels |
| `--radius-full` | 9999px | pills, avatars, status dots |

Current code mixes 10/12/16px across components. Phase 9 should normalize to the
three semantic values above; 12px and 16px are redundant with 10/14 and create
visible inconsistency at small sizes.

---

## 7. Shadows and elevation

| Token | Value | Use |
| --- | --- | --- |
| `--shadow-sm` | `0 1px 2px rgba(15,23,42,.05)` | resting inputs, badges |
| `--shadow` | `0 1px 2px rgba(15,23,42,.04), 0 8px 24px rgba(15,23,42,.06)` | cards |
| `--shadow-md` | `0 12px 32px rgba(15,23,42,.10)` | hovered card, dropdown |
| `--shadow-lg` | `0 24px 60px rgba(15,23,42,.18)` | modal backdrop surface |

Rules:

- Elevation follows intent, not hierarchy fashion: cards rest at `--shadow`,
  modals at `--shadow-lg` plus a scrim, never stacked.
- No `box-shadow` used as the only boundary on cards that sit on gray; keep a
  1px `--border` edge.
- Do not animate shadow size as a hover effect (see §11); use border color and
  translate, which are cheaper.

---

## 8. Components

### 8.1 Button

Current API: `<Button variant="primary|secondary|ghost|danger|warning" size="md|sm" loading disabled className>`.

| Variant | Background | Text | Border |
| --- | --- | --- | --- |
| primary | `--primary-strong` | `#ffffff` | none |
| secondary | `--surface` | `--text` | 1px `--border-strong` |
| ghost | transparent | `--text-soft` | none |
| danger | `#dc2626` | `#ffffff` | none |
| warning | `--warning-fill` (`#f59e0b`) | `--on-warning` (`#111827`) | none |

Specs: min height 40px (sm 32px), padding 0 16px (sm 0 12px), radius
`--radius`, font weight 600, focus ring 2px `--primary` at 2px offset,
disabled at 45% opacity plus `not-allowed` cursor. Loading state keeps stable
width (spinner replaces/leads the label) to avoid layout shift.

Rules: one primary action per view; destructive actions must require a confirm
modal with the order/record id visible; never use `danger` for non-destructive
dismissing.

### 8.2 Card

`<Card>` renders `<section class="card">`. Spec: background `--surface`,
1px `--border`, radius `--radius`, padding `--space-6`/`--space-7`, shadow
`--shadow` at rest. Header slot holds title + metadata; body holds content;
footer holds actions aligned end. Cards are not buttons — interactive cards use a
real link/button wrapper, not a click handler on the `<section>`.

### 8.3 Badge / status

`<Badge tone="slate|green|blue|amber|red|purple">` and
`<StatusBadge status="...">` map the backend enum to label + tone via
`src/utils/format.js`.

Rules:

- Every status maps to a human Indonesian label (see `orderStatusLabels`).
- Tone is a hint, text is the source of truth; unknown statuses fall back to a
  neutral tone, never to a success tone.
- Do not invent tone semantics: `PENDING_PAYMENT` = amber, `PAID` = blue,
  `ACCEPTED` = purple, `PREPARING` = amber, `READY` = green, `COMPLETED` = green,
  `CANCELLED` = red.

### 8.4 Modal

Current `<Modal>` handles Escape, body scroll lock, backdrop click, focus
trap, focus restoration, and `role="dialog"`/`aria-modal`.

- On open, focus moves to the first focusable element inside the dialog (or the
  dialog itself if there is none). Tab and Shift+Tab are trapped; focus cannot
  leave while the modal is open. Focus returns to the trigger on close, and the
  keydown listener plus scroll lock are removed on close/unmount.
- Content is `aria-labelledby` the title rather than only `aria-label`.
- Max width 560px (sm), 720px (md), 960px (wide); scrolls internally, page does
  not move.
- Destructive actions sit on the right, destructive style, disabled while
  submitting; cancel remains enabled.

Single-modal policy: only one Modal may be open at a time. Callers must close
the current modal before opening another; the checkout flow closes the checkout
modal before showing the result. The component logs a development warning if a
second Modal is opened. No stacking manager is implemented and nested modals are
unsupported; "never stacked" in the elevation rules is enforced by policy, not by
a modal manager.

### 8.5 Sidebar

Current `Layout.jsx`: role-based nav (`navItems`), active `NavLink`, mobile
drawer with backdrop, user chip with initials, logout.

Spec:

- Width 248px desktop; off-canvas drawer below 768px with
  `aria-expanded` on the toggle and focus management.
- Role label visible; no navigation items for other roles.
- Active item: `--primary-soft` background, `--primary-dark` text (5.16:1 on
  the student soft surface; `--primary-strong` is only 4.05:1 and fails AA for
  normal text), 3px left indicator (not color alone). The sidebar user-chip
  avatar uses the same `--primary-dark` on `--primary-soft` for the same reason.
- Logo, nav, and footer stay within one scroll container; user chip pinned.
- Icon + label always (icon-only only in the collapsed rail, with
  `aria-label`).

### 8.6 Form fields

`<Field label htmlFor error hint>` wraps a control. Specs: label always visible
(no placeholder-as-label), 40px min height, 1px `--border`, radius `--radius-sm`,
error text 12.5px with `aria-invalid` and `aria-describedby` wiring, success and
error states differ by more than color.

### 8.7 Data display (orders, dashboards)

Order cards are the core pattern: header (id, tenant, timestamp, type), status
row (order status + payment method + payment status), items/summary, footer
(state-specific note + allowed actions). Actions appear only when the backend
lifecycle permits them — `canCancel` is currently `PENDING_PAYMENT` only and
must stay aligned with server rules, not guess them.

---

## 9. State and copy rules

- Status copy lives in `src/utils/format.js`, next to labels and tones.
- Each lifecycle state has exactly one explanatory sentence
  (`orderStatusNote`). Unknown states fall back to a neutral message that does
  not claim the order is active.
- Completed/cancelled/terminal states never display "active" or "monitoring"
  language.
- Do not modify backend status mechanics to fix UI copy.

---

## 10. Responsive principles

- Mobile-first; breakpoints at 640, 768, 1024, 1280px.
- Tables become stacked cards below 768px; never horizontal scroll for primary
  actions.
- Sidebar: static → icon rail → drawer, in that order.
- Touch targets ≥ 40px (44px preferred) on coarse pointers.
- Login and modals use full-bleed padding on small screens, never edge-to-edge
  text.
- Test at 360, 768, 1024, 1440 px. The login demo grid already collapses from
  two columns to one below 640px.
- No `100vh` locks without `100dvh` fallback for mobile browser chrome.

---

## 11. Animation principles (Anime.js, Balanced)

**Phase 8 ships no animation dependency and no animation code.** This section is
the contract for Phase 13.

Principles:

- **Balanced, not flashy:** 150–200 ms for feedback (hover, press, toggle),
  240–320 ms for enter/exit and list transitions. Easing: ease-out for enter,
  ease-in-out for state changes. No elastic/back beyond a subtle 1.02 scale.
- **One motion idea at a time.** A page may stagger list items, but not also run
  a page transition and a modal animation simultaneously.
- **Animate transform and opacity only** for performance; prefer
  `translateY`/`scale`/`opacity`. Avoid animating `width`, `top`, `margin`.
- **Functional, not decorative:** motion signals state change (loading → ready,
  order created → added to list), not ambiance.
- **Respect the user:** `prefers-reduced-motion: reduce` disables movement and
  keeps instant state changes. This is a hard requirement, not a nice-to-have.
- **Never block input.** No animation on a control while it is submitting.
- **Accessibility:** motion must not be used to convey information that is
  already in text; no auto-playing loops over 5 s without pause.

Implementation shape (v4 API, to be pinned in Phase 13):

```jsx
import { createScope } from "animejs";

useEffect(() => {
  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  if (prefersReduced) return undefined;

  const scope = createScope();
  scope.add((animate) => {
    animate(".order-card", {
      translateY: [16, 0],
      opacity: [0, 1],
      duration: 280,
      delay: (el, i) => Math.min(i * 40, 240),
    });
  });

  return () => scope.revert();
}, []);
```

Guidelines for usage:

- Use `useEffect` + `createScope` (the documented React pattern), not a global
  CSS animation hack or a class-name sweep on every render.
- Always return cleanup that reverts the scope; leaked animations on route
  change are a real bug source.
- Prefer CSS transitions for hover/focus; reserve Anime.js for sequenced,
  measured, or layout-aware motion (list entry, modal swap, progress).
- Do not animate on the 10-second order polling refresh — it would re-trigger
  list animation every poll and feel like flicker. Animate only on actual
  insertions/changes, keyed by id.

---

## 12. Reduced motion

Implement at three levels:

1. **CSS:** `@media (prefers-reduced-motion: reduce)` sets
   `* { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }`
   — with care not to disable essential progress indication.
2. **Anime.js:** check the media query before starting any timeline; skip to the
   end state (set final values) rather than rendering nothing.
3. **Behavior:** instant feedback replaces movement. Error shake, success
   check-pop, and number counting are all disabled; the text/color state still
   changes immediately.

Test via OS setting and DevTools emulation; also verify the app still works with
JavaScript throttling and without CSS transitions.

---

## 13. Reusable components to build in Phase 9+

Each entry lists the acceptance criteria Phase 9 must satisfy.

1. **ThemeProvider / `useTheme`** — derives `data-role` from the authenticated
   user, applies role tokens, persists nothing sensitive, exposes
   `roleLabel`. Acceptance: switching session role recolors the shell without a
   page reload; no role leaks into another user's session.
2. **`Button` (polish)** — loading width stability, `aria-busy`, polymorphic
   `as` for links, focus ring token. Acceptance: keyboard-only flow, no layout
   shift on submit.
3. **`Card`, `PageHeader`, `Toolbar`, `StatCard`** — slot-based, consistent
   padding/radius, responsive grid.
4. **`Badge` + `StatusBadge` + `PaymentStatusBadge`** — single source of truth
   in `format.js`; unknown-status fallback; icon cue.
5. **`Modal`** — focus trap, focus restore, `aria-labelledby`, scroll lock with
   nested-modal safety, escape handling, backdrop click policy.
6. **`Field` + form primitives** — `aria-invalid`, `aria-describedby`, inline and
   summary errors, loading/disabled states.
7. **`OrderCard`** — presentational, takes a normalized order view; renders
   state-specific copy and conditional actions; unit-testable without network.
8. **`EmptyState`, `Alert`, `FullScreenSpinner`** — consistent empty/error/loading
   language; alerts dismissible with keyboard.
9. **`Sidebar` / `AppShell`** — responsive nav, focus management, active state,
   role filtering.
10. **`Toast`/notification** — optional, aria-live polite, auto-dismiss with
    pause on hover/focus, manual close.

Explicitly **not** in Phase 8: page-level redesign, new routes, new data
shapes, role color application, animation library install.

---

## 14. Current state vs Phase 9 deliverable

| Area | Status after Phase 9 |
| --- | --- |
| Palettes | Implemented via `data-role` on `<html>`, driven by the JWT session role |
| Role tokens | `[data-role="student"|"merchant"|"admin"]` blocks in `index.css` |
| Typography | Token scale added; family still system fallback (Inter not loaded) |
| Spacing/radius/shadow | Token scale added and applied to shell, buttons, fields, modal, cards |
| Components | `ui.jsx`: Button, Badge, Card (now styled), Modal, Alert, Field, StatCard, icons |
| Modal | `aria-labelledby`, focus trap, Escape, focus restoration, scroll lock |
| Sidebar | Role-themed light shell; mobile drawer focus trap, Escape, focus restore, `aria-expanded`/`aria-controls`, hidden from tab order when closed |
| Bug A | Fixed: `orderStatusNote` per status; COMPLETED reads "Pesanan selesai." |
| Bug B | Fixed: Admin demo quick-login removed; manual admin login remains |
| Reduced motion | `prefers-reduced-motion` shortens transitions/animation; spinner static |
| Tests (current) | Vitest + RTL: 47 tests across 8 files (Phase 9: 25; Phase 10 Batch 1: +8; Phase 10 Batch 2: +14) |
| Anime.js | Not installed (Phase 13) |

### 14.1 Phase 9 implementation notes

- `AuthProvider` writes `document.documentElement.dataset.role` from the session
  role and removes it on logout. The role never comes from the URL.
- `--primary` is the brand fill; `--primary-strong` is the label/text-safe shade.
  Student buttons use `#B85117` (4.97:1 with white text), never `#F07836`.
- Contrast values for the new tokens were recomputed:
  `#B85117`/white 4.97:1, `#9C4710`/white 6.32:1, `#236B91`/white 5.86:1,
  `#5146A5`/white 7.58:1; role surfaces vs body text 13.31–13.53:1.
- The mobile drawer uses instant visibility toggling with a transform-only
  transition. Transitioning `visibility` together with transform caused the
  drawer to remain visually hidden after the class change in some engines.
- `.sidebar .sidebar-close` uses a 2-class selector so the base `display: none`
  beats the later `.icon-button { display: inline-grid }` rule. Without it the
  close X rendered on desktop. Verified: 1440 → none; 390 → grid, drawer hidden
  when closed and visible when open.
- Login/register pages have no `data-role`, so they use the neutral base theme
  (teal `--primary-strong` button, white card). Verified at 1440: no overflow.
- Remaining page-level hardcoded colors are intentionally untouched to limit
  blast radius; the next pass should sweep them.

### 14.2 Phase 10 Batch 2 implementation notes

- `Field` now wires the single control child: the label targets the resolved
  control id, the error gets `id="<id>-error"`, the hint gets
  `id="<id>-hint"`, and the control receives `aria-invalid` plus
  `aria-describedby`. Form-level/server errors stay in a `role="alert"` and are
  deliberately not wired to a field. `CategoryModal` and `TenantModal` split
  field errors from save errors (`fieldError` / `formError`) so both paths are
  announced correctly.
- Admin category table: visually hidden caption names the table, every header
  has `scope="col"`, and row actions are uniquely named
  ("Edit kategori <name>" / "Hapus kategori <name>") so they remain
  distinguishable in a screen-reader table outline.
- `Layout`: the `/student` nav link uses `end`, so "Buat Pesanan" is not
  marked current on `/student/orders`; only the leaf route carries
  `aria-current="page"`.
- `StudentOrdering`: reference and menu failures are separate states. A failed
  tenant/category load shows a retry panel instead of the contradictory
  "Belum ada tenant" empty state, and a failed menu load replaces the menu
  empty state with a retry. The success path and empty states are unchanged.
- Token cleanup: the four stat-icon color pairs now use `--info`,
  `--warning`, `--success`, `--purple`, and `--purple-soft` instead of exact
  literals. The warning button uses the new `--warning-fill`,
  `--warning-fill-strong`, and `--on-warning` tokens, preserving the approved
  amber fill (8.26:1 resting, 5.57:1 hover).
- Student contrast: `.sidebar-link.active` and `.sidebar-user .avatar` moved
  from `--primary-strong` (`#B85117`, 4.05:1 on `#FFE3CF`) to
  `--primary-dark` (`#9C4710`, 5.16:1). Both are text/icon-on-soft uses, so
  the darker shade is the correct token.
- Defined-but-unused tokens (`--accent`, `--accent-soft`, `--shadow-sm`,
  `--shadow-md`, `--space-1`, `--space-9`) were kept: they belong to the
  documented scale/token set, not to dead overrides. Hardcoded `#fff` on
  modal/dropdown surfaces was also left alone because `--surface` is
  role-tinted and those surfaces intentionally stay neutral white.

---

## 15. Accessibility checklist (redesign gate)

Phase 9 verified: new-token contrast (§14.1), Modal `aria-labelledby` + trap +
restore (unit tests), drawer trap/Escape/restore and `aria-expanded` (unit tests
and browser at 1440/1024/768/390), and reduced-motion computed styles.
Items below remain the gate for page-level rollout.

- [ ] Contrast ≥ 4.5:1 body, ≥ 3:1 large text and UI boundaries
- [ ] All status text conveyed without color alone
- [ ] Visible focus indicator on every interactive element
- [ ] Modal: focus trap, restore, labelled, escapable
- [ ] Tables/cards: semantic structure, header associations
- [ ] Forms: labels, errors announced, `autocomplete` set
- [ ] Reduced motion verified in CSS and JS animation paths
- [ ] Zoom to 200% without loss of function or clipping
- [ ] Touch targets ≥ 40px

---

## 16. Anime.js compatibility audit and Phase 13 recommendation

**Verified facts (as of this writing):**

- Anime.js latest stable is **5.0.0**; the latest 4.x line is **4.5.0**.
- 5.0.0 is a major release with a documented v4 → v5 migration path; the
  official docs carry separate "v4 to v5" and "v3 to v4" migration guides.
- The official React guidance is **not** a React wrapper: it combines React
  `useEffect()` with Anime.js `createScope()`, returning a cleanup that reverts
  the scope. This is the pattern to standardize on.
- The project has **no** animation dependency today; `package.json` lists only
  `axios`, `react`, `react-dom`, `react-router-dom` (plus Vite/React plugins).

**Compatibility assessment with React 19 + Vite 6:**

- Anime.js is a framework-agnostic ESM library; it does not depend on React,
  so it is compatible in principle with React 19 and Vite 6.
- The real risk is not bundler compatibility but **lifecycle discipline**:
  animations created outside a cleaned-up scope leak across route changes and
  strict-mode double effects. The `createScope` + `useEffect` cleanup pattern
  is what makes it safe.
- v5 vs v4 is an API decision, not a technical blocker. v4.5.0 is the lower-risk
  choice for a team that wants the documented, widely used `animate`/`stagger`
  API; 5.0.0 should be adopted only after the migration guide is read and the
  team accepts the newer API surface.

**Recommendation for Phase 13:**

1. Pin one version explicitly in `package.json` (no `^` floating major).
2. Install as a single dependency; do not add animation helper libraries.
3. Create one `useAnimationScope` wrapper that owns `createScope`, the
   reduced-motion check, and cleanup, so no page handles lifecycle manually.
4. Animate only: list entry keyed by id, modal enter/exit, button press feedback,
   progress/stepper transitions. Avoid the 10-second order polling path.
5. Add a test that runs with `prefers-reduced-motion: reduce` and asserts no
   animation is started (e.g. mock the module and assert `createScope` not
   called).
6. Measure with the Performance panel; keep new JS transfer under a small budget
   and confirm Lighthouse/INP does not regress on the order list.
7. Re-verify the production build and Cloudflare Pages deploy after install
   (deployment config is out of scope and must not change here).

**Do not install before Phase 13.** Anime.js is explicitly out of scope for
Phases 8–12; installing it now would add weight for zero usage.

---

## 17. Do / Don't

**Do**

- Put new values in tokens, then use the token.
- Keep status copy and tone mapping in one module.
- Use real elements for actions (`button`/`a`), not clickable divs.
- Gate motion behind a reduced-motion check and a cleanup function.
- Keep the backend contract untouched; adapt the UI to the API's actual enum.

**Don't**

- Hard-code a per-role palette inside a component.
- Use Student orange with white label text (2.82:1).
- Add a dependency "because it is Phase 13" before Phase 13.
- Add animation to polling refreshes.
- Store, default, or display the Admin password anywhere client-side.
- Refactor page structure in Phase 8 beyond what the two bug fixes require.
