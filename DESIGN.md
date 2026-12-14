---
name: thing
description: A self-hosted, markdown-backed tracker whose schema you own.
colors:
  ground: "oklch(0.158 0.015 150)"
  ground-lift: "oklch(0.216 0.022 150)"
  inset: "oklch(0.18 0.012 150)"
  surface: "oklch(0.211 0.017 150)"
  raised: "oklch(0.248 0.02 150)"
  line: "oklch(0.3 0.022 150)"
  line-strong: "oklch(0.369 0.026 150)"
  line-interactive: "oklch(0.547 0.03 150)"
  ink: "oklch(0.953 0.01 150)"
  muted: "oklch(0.731 0.018 150)"
  faint: "oklch(0.656 0.016 150)"
  glass: "oklch(0.2586 0.035 150 / 0.78)"
  glass-strong: "oklch(0.2832 0.035 150 / 0.84)"
  glass-edge: "rgba(255,255,255,0.12)"
  pane-wash: "oklch(0.158 0 0 / 0.62)"
  pane-glass: "color-mix(in srgb, {colors.accent} 10%, {colors.glass})"
  accent: "#c8d96b"
  accent-ink: "#14180f"
  accent-on-wash: "#c8d96b"
  accent-wash: "#c8d96b1e"
  accent-wash-hover: "color-mix(in srgb, {colors.accent} 24%, transparent)"
  danger: "#f08a72"
  warning: "#dcaa54"
typography:
  display:
    fontFamily: "Maple Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "36px"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Maple Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "26px"
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  heading:
    fontFamily: "IBM Plex Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "normal"
  body:
    fontFamily: "IBM Plex Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  small:
    fontFamily: "IBM Plex Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "Maple Mono, ui-monospace, monospace"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: "0.09em"
  data:
    fontFamily: "Maple Mono, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "inherit"
rounded:
  field: "12px"
  card: "18px"
  card-lg: "22px"
  sheet: "28px"
  pill: "999px"
spacing:
  space-1: "4px"
  space-2: "8px"
  space-3: "12px"
  space-4: "16px"
  space-5: "24px"
  space-6: "32px"
  space-7: "48px"
  space-8: "64px"
control:
  fine: "36px"
  standard: "40px"
  coarse: "44px"
  field-fine: "40px"
  field-coarse: "44px"
  icon: "40px"
  icon-coarse: "44px"
  dock: "68px"
  capture: "56px"
  header: "64px"
motion:
  ease-out: "cubic-bezier(0.16, 1, 0.3, 1)"
  fast: "120ms"
  base: "180ms"
  slow: "240ms"
elevation:
  float: "0 20px 50px -22px rgba(0,0,0,0.72)"
  dock: "0 18px 40px -16px rgba(0,0,0,0.66)"
  glass-blur: "24px"
  glass-saturate: "150%"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.pill}"
    padding: "10px 16px"
    height: "40px"
  button-ghost:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "10px 16px"
    height: "40px"
  icon-button:
    backgroundColor: "{colors.glass}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "40px"
  input:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.field}"
    padding: "8px 12px"
    height: "40px"
  glass-bar:
    backgroundColor: "{colors.glass}"
    rounded: "{rounded.pill}"
    height: "68px"
  sheet:
    backgroundColor: "{colors.glass-strong}"
    rounded: "{rounded.sheet}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
---

# Design System: thing

<!-- impeccable:design-map -->
Name: thing
Colors: primary: accent #c8d96b; secondary: danger #f08a72; tertiary: warning #dcaa54; neutral: ground oklch(0.158 0.015 150); custom: glass oklch(0.2586 0.035 150 / 0.78); primary: accent-ink #14180f (+22 more in the sidecar)
Fonts: Maple Mono (display, title, label, data); IBM Plex Sans Variable (heading, body, small)
Spacing: space-1 4px, space-2 8px, space-3 12px, space-4 16px, space-5 24px, space-6 32px, space-7 48px, space-8 64px
Radius: field 12px, card 18px, card-lg 22px, sheet 28px, pill 999px
North Star: "Night Glass"
Rules:
- The Theme Is the Accent Rule. There is no second appearance setting.
- The Chrome Text Rule. Glass can sit over a user's brightest photo, and a bright
- The Scrim Is Not a Colour Rule. An overlay scrim is the page itself, blurred and
- The Glass Is Chrome Rule. Glass is allowed on navigation, headers, toolbars,
- The One Light Rule. The gradient exists to give the glass something to refract.
- The Shared Accent Rule. The accent is one shared property of a space, not a
- The Profile Theme Rule. A reader may also store a profile accent in Account
- The One Accent Rule. The accent marks state and one primary action.
- The Light Is the Same Instrument Rule. Light mode is not a skin.
- The Mono Is a Voice Rule. Maple Mono sets display and page titles, the record title
- The Ligatures Stay Home Rule. The display role sets
- The Keys Are Mono Rule. Identifiers and measurements are mono and tabular;
- The Property Identity Rule. A property is named by its accent-coloured title and a
- (+4 more)
Don't:
- Don't blur a table, a record body, a property grid, a form or prose.
- Don't put a glass panel inside another glass panel; nested cards are a defect.
- Don't add a second accent, a gradient to a component, a neon glow or a decorative
- Don't use glass as a way to avoid choosing a layout; every glass surface has one
- Don't animate layout, tables or prose; only transform, opacity, colour and the
- Don't turn the product into a travel app: no photographic covers, mascots,
- Don't replace the type voice: Maple Mono and IBM Plex Sans stay.
Map: web/src/lib/accent.ts
Map: web/package.json
Map: web/src/components/ui/controls.tsx
Map: web/src/components/ui/sheet.tsx
Map: web/src/components/ui/toast.tsx
Map: web/src/lib/accent.test.ts
Full: .impeccable/design-full.md (read a section when you need its detail)

## Views that answer

A grouped ledger divides its rows under one select property's options in
that property's saved order, with a trailing No value section; the section heading is a pill on the
same tray and stays at the leading edge while the columns scroll sideways. A saved tone rule paints
the whole row pill: the first matching rule wins, the tone replaces the row's ground, and the
checkbox, pinned rail and action rail stay readable on top. A List reads as a title-led summary
rather than a squeezed table, and a Tree nests that same summary under its parent disclosure. A
pivot is a read-only matrix: one select's options down a sticky label column, another's across the
header row in saved order with a trailing No value lane, a totals row and column over the same rows
the table's footer would, and every cell right-aligned in the mono face. The Queries page uses the
same glass header and matte ledger grammar: saved queries sit in a card of inset rows naming their
types and condition count; a query's results are one ledger of record titles, type chips that open
each type's page, and update dates; the editor is the shared sheet with the shared condition rows
and title/updated sorts.

The Changelog page follows the same inset grammar: each release is a matte card whose sections sit in a recessed tray as surface cards, an older flat change list is a tray of surface rows, and the versions index is a glass card with its links in a recessed tray of glass pills.
