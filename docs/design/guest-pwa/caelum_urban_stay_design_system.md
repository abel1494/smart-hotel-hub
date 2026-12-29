---
name: "Caelum Urban Stay — Design System"
description: "Minimalist luxury hospitality design system for Caelum Urban Stay guest PWA, built on Floral White, Oxford Blue, Space Cadet, Desert Sand, and Antique Brass."
---

## Overview

Caelum Urban Stay ("Above the Bustle, Beyond Comfort") embodies quiet, architectural luxury for modern urban travelers. The interface feels calm, unhurried, and tactile—like a printed concierge folio or brass-inlaid keycard. Generous Floral White negative space frames crisp Oxford Blue typography, Space Cadet active states, Desert Sand soft surfaces, and Antique Brass accents.

The design style is **Minimalist Luxury Hospitality**: clean surfaces, generous whitespace, rounded corners (`12px`–`16px`), and subtle `1px` hairline borders in Desert Sand instead of heavy drop shadows.

## Colors

The palette strictly preserves the five Caelum Urban Stay brand colors alongside contrast-verified surface and text pairings.

- **Floral White (`#F4F0E8`):** Primary canvas background, evoking warm cotton stationery.
- **Oxford Blue (`#0D1E3B`):** Primary dark for headings, primary CTAs, and high-contrast ink.
- **Space Cadet (`#203565`):** Secondary dark for active tabs, selected states, and featured dark cards.
- **Desert Sand (`#E5CCB3`):** Soft surface for subtle cards, dividers, and `1px` hairline borders.
- **Antique Brass (`#C5A28C`):** Accent for architectural icons, highlights, and status badges.

```yaml
colors:
  floral-white: "#F4F0E8"
  oxford-blue: "#0D1E3B"
  space-cadet: "#203565"
  desert-sand: "#E5CCB3"
  antique-brass: "#C5A28C"
  accent: "#C5A28C"
  on-accent: "#0D1E3B"
  success: "#2E5A44"
  on-success: "#FFFFFF"
  error: "#93000A"
  on-error: "#FFFFFF"
  light:
    primary: "#0D1E3B"
    on-primary: "#F4F0E8"
    secondary: "#203565"
    on-secondary: "#F4F0E8"
    surface: "#F4F0E8"
    on-surface: "#0D1E3B"
    surface-container-lowest: "#FEFCF8"
    on-surface-container-lowest: "#0D1E3B"
    surface-container: "#E5CCB3"
    on-surface-container: "#0D1E3B"
    surface-variant: "#E6E2DA"
    on-surface-variant: "#484741"
    outline: "#797770"
    outline-variant: "#E5CCB3"
```

## Typography

Refined editorial serif headings (**Playfair Display**) establish architectural prestige, paired with **Plus Jakarta Sans** for clean, legible mobile UI controls and **Source Code Pro** for room numbers, PIN digits, QR passcodes, and itemized folio figures.

```yaml
typography:
  display-lg:
    fontFamily: "Playfair Display"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Playfair Display"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Playfair Display"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Playfair Display"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-lg:
    fontFamily: "Source Code Pro"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 2px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.4px
```

## Layout & Spacing

Mobile-first fluid layout (`390px` target width) with generous `20px`–`24px` horizontal page padding and a strict `4px` / `8px` spacing rhythm. Cards and sections breathe with ample negative space rather than dense packing.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 20px
```

## Elevation & Depth

Flat, tactile surface hierarchy with **zero heavy drop shadows**. Depth is achieved through subtle tonal contrast (`#F4F0E8` Floral White canvas -> `#FEFCF8` elevated ivory cards -> `#E5CCB3` Desert Sand soft surfaces) and crisp `1px` hairline borders in Desert Sand (`outline-variant`). Floating elements (such as the bottom cart bar) use solid Oxford Blue or Space Cadet surfaces with high-contrast text.

## Shapes

Soft, architectural corner radii between `12px` and `16px` for cards, inputs, and buttons, with pill (`9999px`) reserved for status badges and category chips.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Calm, unhurried transitions that feel deliberate rather than snappy. Interactive states shift color or opacity smoothly without layout bounce.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, composed, and discreetly attentive—never salesy or robotic.
- **Capitalisation:** Title Case for primary headings, navigation, and action buttons ("Enter Room Hub", "Express Folio"); Sentence case for helper text and descriptions.
- **Numbers & currency:** Always use `tabular-nums` for prices (`$24.00`), timestamps (`09:30 AM`), and room numbers (`Room 402`).
- **Button labels:** Clear action phrases ("Enter Room Hub", "Confirm Booking", "View Cart").

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
