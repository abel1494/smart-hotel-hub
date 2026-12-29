---
name: "Caelum Urban Stay — Operations Design System"
description: "Minimalist, architectural hospitality SaaS design system for Caelum Urban Stay, pairing Oxford Blue and Floral White with Desert Sand surfaces and Antique Brass accents."
---

## Overview

Caelum Urban Stay ("Above the Bustle, Beyond Comfort") embodies quiet urban luxury and operational precision. The interface serves front-office concierges, duty managers, and culinary staff who need calm, high-readability tools during peak check-in and service windows.

The design follows an **architectural minimalist** style: generous Floral White breathing room, crisp Oxford Blue navigation anchors, Desert Sand table headers, and Antique Brass hairline borders. Every view prioritizes scannability, tabular clarity, and zero visual clutter.

## Colors

The palette is strictly anchored to Caelum Urban Stay's five brand colors, paired with accessible foreground tones for WCAG AA compliance across light surfaces and dark navigation chrome.

- **Floral White (`#F4F0E8`):** Primary application background (`surface`).
- **Oxford Blue (`#0D1E3B`):** Persistent sidebar, primary dark headers, and high-contrast ink (`oxford-blue`, `primary-dark`, `on-surface`).
- **Space Cadet (`#203565`):** Primary action buttons, active navigation states, and interactive focus (`space-cadet`, `primary`).
- **Desert Sand (`#E5CCB3`):** Soft surface for table headers, subtle summary cards, and secondary containers (`desert-sand`, `surface-container`).
- **Antique Brass (`#C5A28C`):** Accent for SLA timer badges, active highlights, and hairline borders (`antique-brass`, `accent`, `outline`).

```yaml
colors:
  oxford-blue: "#0D1E3B"
  space-cadet: "#203565"
  floral-white: "#F4F0E8"
  desert-sand: "#E5CCB3"
  antique-brass: "#C5A28C"
  primary: "#203565"
  on-primary: "#FFFFFF"
  primary-dark: "#0D1E3B"
  on-primary-dark: "#F4F0E8"
  surface: "#F4F0E8"
  on-surface: "#0D1E3B"
  surface-container-lowest: "#FFFFFF"
  on-surface-container-lowest: "#0D1E3B"
  surface-container-low: "#FEFCF8"
  on-surface-container-low: "#0D1E3B"
  surface-container: "#E5CCB3"
  on-surface-container: "#0D1E3B"
  surface-variant: "#E6E2DA"
  on-surface-variant: "#31302B"
  accent: "#C5A28C"
  on-accent: "#2B1708"
  outline: "#C5A28C"
  outline-variant: "#E5CCB3"
  success: "#1F5E3B"
  on-success: "#FFFFFF"
  success-container: "#E3F2E9"
  on-success-container: "#143D26"
  warning: "#8C5A1E"
  on-warning: "#FFFFFF"
  warning-container: "#F7EBDD"
  on-warning-container: "#422B1B"
  error: "#93000A"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#410002"
```

## Typography

A refined editorial-meets-operations pairing: **Libre Baskerville** brings architectural poise to page titles and brand wordmarks, **PT Sans** delivers crisp legibility for dense tables, forms, and kitchen tickets, and **PT Mono** anchors room numbers, SLA timers, and folio figures with tabular precision.

```yaml
typography:
  display-lg:
    fontFamily: "Libre Baskerville"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Libre Baskerville"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Libre Baskerville"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Libre Baskerville"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "PT Sans"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "PT Sans"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "PT Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "PT Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "PT Sans"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.25px
  label-md:
    fontFamily: "PT Sans"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.5px
  label-sm:
    fontFamily: "PT Sans"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 14px
    letterSpacing: 0.5px
  mono-lg:
    fontFamily: "PT Mono"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  mono-md:
    fontFamily: "PT Mono"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "PT Mono"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.25px
```

## Layout & Spacing

The desktop web operations workspace uses a fixed `256px` Oxford Blue sidebar paired with a fluid main content area on Floral White, bounded by `32px` page padding and a `24px` grid gutter. All spacing adheres to a `4px` / `8px` base unit so KPI cards, table rows, and Kanban columns align cleanly.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 32px
```

## Elevation & Depth

Hierarchy relies on **tonal layering and subtle hairline borders** (`1px` Antique Brass or Desert Sand outlines) rather than heavy drop shadows. Cards sit cleanly on `surface-container-lowest` (`#FFFFFF`) or `surface-container-low` (`#FEFCF8`) against the Floral White canvas, with modals using a restrained ambient shadow and an Oxford Blue backdrop scrim.

## Shapes

Corners are crisp and architectural: `8px` (`DEFAULT`) for cards, modals, and Kanban tickets; `6px` (`sm`) for buttons and form inputs; and `9999px` (`full`) for status pills and SLA timer badges.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are brisk and understated—hover states and status shifts resolve in `120ms` using `ease-out`, while modal drawers enter smoothly in `200ms`. Nothing pulses or loops decoratively.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Calm, composed, and exact. No marketing fluff or exclamation marks in operational interfaces.
- **Capitalisation:** Title Case for navigation items, table headers, and action buttons (`Check-In`, `Start Cooking`, `Mark Ready`); sentence case for helper notes and order instructions.
- **Numbers & Timers:** Always use `tabular-nums` for room numbers, currency (`$1,240.00`), and elapsed SLA timers (`08:42`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
