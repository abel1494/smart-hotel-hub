---
name: "Caelum Urban Stay — Field Operations"
description: "Minimalist, high-contrast operational mobile design system for Caelum Urban Stay hotel field staff, built around Oxford Blue, Floral White, Desert Sand, and Antique Brass."
---

## Overview

Caelum Urban Stay ("Above the Bustle, Beyond Comfort") pairs boutique hospitality warmth with crisp, zero-ambiguity operational clarity. The field staff mobile interface is designed for Housekeeping, Room Service Runners, and Facility Guards working one-handed while walking through corridors, elevators, and amenity floors.

The visual style is **Minimalist & High-Contrast Operational**: generous Floral White breathing room, solid Oxford Blue primary actions and navigation bars, Desert Sand task containers, and Antique Brass accents reserved for SLA urgency, active navigation indicators, and camera scanner brackets. Every tap target is oversized (`min-h-12` / `48px`+) for reliable one-handed use in motion.

## Colors

The palette is strictly anchored to Caelum Urban Stay's five brand colors, with semantic status pairs for SLA alerts and QR pass verification:

- **Oxford Blue (`#0D1E3B`)** (`primary`): App bar, primary "Sign In" and action buttons, QR scanner dark overlay, and high-contrast ink on light surfaces.
- **Space Cadet (`#203565`)** (`secondary`): Active filter chips, secondary dark cards, and elevated dark surfaces inside the scanner flow.
- **Floral White (`#F4F0E8`)** (`surface`): Primary screen canvas background, keeping field screens calm and glare-free.
- **Desert Sand (`#E5CCB3`)** (`surface-container`): Soft surface for task cards, form containers, and verification sheets.
- **Antique Brass (`#C5A28C`)** (`accent`): SLA timer alerts, active bottom navigation highlights, viewfinder corner brackets, and architectural logo accents.

```yaml
colors:
  oxford-blue: "#0D1E3B"
  space-cadet: "#203565"
  floral-white: "#F4F0E8"
  desert-sand: "#E5CCB3"
  antique-brass: "#C5A28C"
  primary: "#0D1E3B"
  on-primary: "#F4F0E8"
  secondary: "#203565"
  on-secondary: "#F4F0E8"
  surface: "#F4F0E8"
  on-surface: "#0D1E3B"
  on-surface-variant: "#374766"
  surface-container-low: "#FEFCF8"
  surface-container: "#E5CCB3"
  on-surface-container: "#0D1E3B"
  surface-container-high: "#EAD5BF"
  accent: "#C5A28C"
  on-accent: "#0D1E3B"
  outline: "#4F5E7F"
  outline-variant: "#C9C6BF"
  success: "#1B5E20"
  on-success: "#FFFFFF"
  success-container: "#D7F0D9"
  on-success-container: "#0B3B10"
  warning: "#755846"
  on-warning: "#FFFFFF"
  warning-container: "#FFEDE4"
  on-warning-container: "#2B1708"
  error: "#93000A"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#410002"
```

## Typography

**Playfair** brings the architectural Didone heritage of the Caelum wordmark to screen titles and room numbers, while **Red Hat Text** delivers crisp geometric legibility for task notes, filter tabs, and action buttons at arm's length. **Spline Sans Mono** handles elapsed SLA timers (`tabular-nums`), room codes, and QR pass time windows.

```yaml
typography:
  display-lg:
    fontFamily: "Playfair"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Playfair"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Playfair"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Red Hat Text"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Red Hat Text"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Red Hat Text"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Red Hat Text"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Red Hat Text"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Red Hat Text"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.5px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first single-column layout (`390px` viewport) built on a strict `4px` / `8px` spatial grid. Outer horizontal page padding is `16px` (`gutter-md`), with `12px`–`16px` vertical gaps between task cards so items never crowd while scrolling one-handed. All primary interactive controls (buttons, filter chips, bottom nav items) maintain a minimum `48px` touch target height.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy relies on **tonal surface contrast** rather than heavy drop shadows: Floral White (`#F4F0E8`) base canvas, Desert Sand (`#E5CCB3`) task cards, and Oxford Blue (`#0D1E3B`) app bars and primary buttons. Cards use crisp, subtle hairline borders (`outline-variant`) only where needed for separation, while floating overlays (such as the QR verification bottom sheet) use a clean top radius and soft ambient elevation.

## Shapes

Clean, approachable rounded geometry suited for hospitality hardware and Flutter Material 3 surfaces: `16px` (`rounded-lg`) on task cards, `12px` (`rounded-md`) on primary buttons and form inputs, `9999px` (`rounded-full`) on filter pills and status badges, and `24px` (`rounded-xl`) on bottom sheets.

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and immediate so staff never wait on animations while walking. Button presses and tab switches complete in `120ms`, while bottom sheets and verification results slide in smoothly over `220ms` with a decelerating curve.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Calm, direct, and operational. Every label communicates status or action in 1–3 words without hospitality fluff.
- **Capitalisation:** Title Case for primary action buttons (`Sign In`, `On The Way`, `Completed`) and navigation items (`Tasks`, `QR Scanner`, `Profile`); Sentence case for guest notes and verification messages.
- **Numbers & Timers:** Elapsed SLA timers use `mm:ss` format in `Spline Sans Mono` with `tabular-nums`; facility time windows use 24-hour `HH:MM–HH:MM` notation.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
