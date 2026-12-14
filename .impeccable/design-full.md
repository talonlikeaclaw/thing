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

## Overview

**Creative North Star: "Night Glass"**

thing is a field guide read through a lit instrument. The room is dark and the
instrument is on: a ground tinted by the space's own accent under a soft top light, with
the system's own chrome — the header, the rail, the phone dock, sheets, menus, the
command palette, the save state — floating above the page as frosted glass. The user's
data never floats.
Tables, ledgers, record bodies, forms and property grids sit on matte, opaque stock so
they stay still and readable while the chrome moves over them.

The world supplies type, palette, density, material and one signature move — the
floating glass dock whose active destination is an inverted circular seal. It does not
supply the navigation model or the controls: routes, permissions, tables, fields and
keyboard behaviour are the standard web ones this product already had.

The reference is the self-hosted travel planner TREK, read from its source rather than
its screenshots: a near-black ground with a radial screen wash, translucent panels at
roughly 60% with a 1px lit edge, 24–40px backdrop blur at 1.8 saturation, full-pill
chrome, 42px circular destinations, a 56px raised action, 26–28px sheets and one wide
ambient shadow. What does not transfer is its travel content: no photographic covers,
no mascots, no playful colour, no card grid of trip tiles.

**Key Characteristics:**
- A top-lit ground in the space's accent hue: Ground Lift at the top edge, Ground in the
  middle, Inset at the bottom. Lichen, the default, is `#080f09` ground; Cyan is
  `#060f10` and Pink `#120a0d`.
- Frosted glass for chrome only: 78% fill at rest and 84% for sheets in dark, 82% white
  in light, 18–24px blur, 150–160% saturation, one lit 1px edge, one wide ambient shadow.
  The fill carries more of the space's hue than the matte ladder. Chrome text has its own
  muted/faint step that stays at 4.5:1 even over a bright photo.
- Matte, opaque surfaces for data: cards at Surface (Lichen dark `#131b14`; `#fafaf7` in
  light) with a single hairline border and no blur.
- Pills for actions and segments, circles for icon actions, 12/18/28px corners for
  fields, cards and sheets. The capture action is the one saturated circle.
- Maple Mono for display, page titles, record titles, keys, counts and labels; IBM Plex
  Sans for sentences. The type voice is unchanged from the field guide.
- One shared accent per space, chosen from six contrast-tested presets. Lichen is the
  default. It marks state, focus and the primary action; it never fills large areas.
- Reading order never moves. Only thumb-zone action order and the dock mirror with
  handedness.

**The mark.** The browser tab, bookmark and home-screen icon are the product's own model:
a 2 × 2 ledger, three filled cells and one empty cell, with the top-left cell in the
accent. It is a table with one value, not a document glyph. The SVG follows
`prefers-color-scheme` — the dark ground and ink flip on light — and the committed
apple-touch and manifest PNGs use the dark mark, because the OS owns their background.
The colours are literal rather than tokens: an icon renders outside the document's
cascade, so the six space accents cannot reach it.

## Colors

The palette is functional. The ground carries the light; the glass carries the chrome;
the accent carries state. No colour appears without a job.

### The room takes the space's hue
Every neutral token is a lightness step with the hue supplied by the space's accent:
`oklch(L C var(--theme-hue))`. Hue moves; lightness — and therefore the contrast budget —
does not. The matte ladder stays a tinted black; the glass fill carries more chroma, so a
Cyan header is a teal pane and a Pink header a plum one.

| Role | dark L | dark C | light L | light C |
|---|---|---|---|---|
| `ground` | 0.158 | 0.015 | 0.951 | 0.012 |
| `ground-lift` | 0.216 | 0.022 | 0.984 | 0.005 |
| `inset` | 0.180 | 0.012 | 0.932 | 0.016 |
| `surface` | 0.211 | 0.017 | 0.984 | 0.004 |
| `raised` | 0.248 | 0.020 | 0.945 | 0.014 |
| `line` | 0.300 | 0.022 | 0.882 | 0.020 |
| `line-strong` | 0.369 | 0.026 | 0.813 | 0.022 |
| `line-interactive` | 0.547 | 0.030 | 0.629 | 0.024 |
| `ink` | 0.953 | 0.010 | 0.227 | 0.010 |
| `muted` | 0.731 | 0.018 | 0.501 | 0.018 |
| `faint` | 0.656 | 0.016 | 0.502 | 0.016 |
| `chrome-muted` | 0.892 | 0.015 | 0.406 | 0.015 |
| `chrome-faint` | 0.861 | 0.016 | 0.420 | 0.016 |
| `action-fallback` | 0.335 | 0.012 | 0.942 | 0.010 |
| `glass` | 0.2586 | 0.035 | 0.985 | 0.006 |
| `glass-strong` | 0.2832 | 0.035 | 0.988 | 0.006 |

Alpha stays fixed: glass 0.78 dark / 0.82 light, glass-strong 0.84 / 0.86. The pane wash
keeps C 0 and its scheme's alpha because it sits over pictures.

| Accent | dark hue | light hue | dark ground | light ground |
|---|---|---|---|---|
| `lichen` | 150 | 95 | `#080f09` | `#f1efe6` |
| `yellow` | 98 | 96 | `#0e0d06` | `#f1efe6` |
| `orange` | 64 | 52 | `#110c07` | `#f6ede8` |
| `cyan` | 206 | 207 | `#060f10` | `#e6f1f3` |
| `green` | 147 | 147 | `#090f09` | `#eaf1ea` |
| `pink` | 353 | 356 | `#120a0d` | `#f6ecef` |

Lichen is pinned to 150°/95°, so the default space keeps today's room. The ladder is
declared on `:root` and on any `[data-accent]` element, so a subtree — the Appearance
preview — resolves its own room rather than inheriting the page's.

**The Theme Is the Accent Rule.** There is no second appearance setting. A space's accent
sets the state colour and the room's hue together; an unset accent is Lichen.

### Ground and matte surfaces
- **Night Ground** (`{colors.ground}`): the page canvas.
- **Ground Lift** (`{colors.ground-lift}`): the top stop of the fixed radial wash; the
  light source that makes the glass legible.
- **Night Inset** (`{colors.inset}`): the bottom stop and the recessed band behind table
  headers.
- **Understory** (`{colors.surface}`): matte cards — the space ledger, the record sheet,
  the table scrollport, a settings section.
- **Canopy Shadow** (`{colors.raised}`): hover fills, inner fields, quiet emphasis.
- **Hairline** (`{colors.line}`): every card border, divider and table rule.
- **Hairline Lit** (`{colors.line-strong}`): hover borders.
- **Field Edge** (`{colors.line-interactive}`): the resting border of an input or a
  filter chip; held at 70% so a field is a soft well, not a drawn box.
- **Moon Ink** (`{colors.ink}`), **Fog** (`{colors.muted}`), **Distant Fog**
  (`{colors.faint}`): primary, secondary and quietest text. Each keeps its lightness in
  every theme, so Faint clears 4.5:1 on the inset, the surface and the raised step in all
  twelve theme/scheme rooms.

### Glass
- **Glass** (`{colors.glass}`): the resting chrome — app header, desktop rail, phone
  dock, toolbars, menus, the record save row. The themed fill at 78% in dark
  (`oklch(0.2586 0.035 var(--theme-hue) / 0.78)`) and 82% in light.
- **Glass Strong** (`{colors.glass-strong}`): surfaces that must stay readable while the page
  shows through — sheets, the command palette, menus, toasts, the bulk bar. One lightness
  step above Glass, at 84% in dark and 86% in light.
- **Glass Edge** (`{colors.glass-edge}`): the 1px lit rim that gives the panel its edge.
- Blur 24px at 150% saturation for chrome; 18–20px at 160% for menus and sheets,
  so what passes under stays legible as colour and shape. One wide shadow
  (`--shadow-float`; `--shadow-dock` on the dock). The edge and the shadow are one
  declaration; a glass panel never adds a second border or a ghost card.

**The Chrome Text Rule.** Glass can sit over a user's brightest photo, and a bright
backdrop lifts the composite. Chrome therefore carries its own text step —
`--color-chrome-muted` and `--color-chrome-faint` in dark, a darker pair in light —
which clears 4.5:1 against the lightest composite the fill can produce. Data surfaces
keep `muted`/`faint`; the photo viewer is exempt.

**The Scrim Is Not a Colour Rule.** An overlay scrim is the page itself, blurred and
dimmed. It never adds a coloured wash; a tint over the themed ground reads as a flat
plate and cheapens the glass. Dim to 55% in dark and 80% in light so a bright photo
under a sheet cannot turn the panel pale.

**The Glass Is Chrome Rule.** Glass is allowed on navigation, headers, toolbars,
overlays, menus, toasts and floating actions. It is never the ground of a table cell, a
record body, a property grid, a form, or any text the user is reading or editing. A
surface that holds data is opaque. When the browser cannot blur, the fill goes opaque
and the edge stays.

**The One Light Rule.** The gradient exists to give the glass something to refract. It
is a wash on the canvas, not a panel: no stripes, no grain, no image, no second
gradient on a component.

### The tint and the accent
- **Accent Wash** (`{colors.accent-wash}`): the only tint, 12% of the chosen accent. It
  marks selection, the active destination, the search match and drag.
- **Accent Wash Hover** (`{colors.accent-wash-hover}`): the same tint one step up, 24%,
  for a hover or focus that must be seen: a card pane under the pointer and a menu row.
  It is derived from the accent, so all six accents and every space accent follow.
- **Accent on Wash** (`{colors.accent-on-wash}`): accent as text on the wash. Dark uses
  the accent itself; light darkens it so all six clear 4.5:1 over the wash on every
  surface. Lichen's light on-wash is `#525f18`.
- **Accent** (`{colors.accent}`): focus rings, the primary pill, the active glyph and the
  capture circle. At full strength it is text, a glyph or one small action surface.

### Semantic
- **Ember** (`{colors.danger}`): validation errors and destructive intent; text only.
- **Amber** (`{colors.warning}`): degraded connection state, never decoration.

### Highlight accent
The accent is a property of the space: an owner chooses one of six rooms in **Space
settings > Appearance**, and every member's open client applies it live through
`space.updated`. Each option renders a small preview of the ground, glass and accent it
will produce. Editors and viewers see the current preset with its radios disabled.
The value lives in `space.yml` under the optional `accent` key (schema 4) and is written
through the owner-only `PATCH /api/spaces/{space}`. An unknown id or a hex value is a
`422` field `accent`; a hand-edited unknown value renders as Lichen. A reader's profile
accent and override live in the accounts database and are written through
`PATCH /api/auth/me`.

| id | label | dark accent | dark ink | dark wash | light accent | light ink | light wash |
|---|---|---|---|---|---|---|---|
| `lichen` | Lichen | `#c8d96b` | `#14180f` | `#c8d96b1e` | `#5f6f1e` | `#f7f8f0` | `#5f6f1e1e` |
| `yellow` | Yellow | `#f2d64b` | `#1a1503` | `#f2d64b1e` | `#6f5d00` | `#fbf9ea` | `#6f5d001e` |
| `orange` | Orange | `#f5a24a` | `#1c1204` | `#f5a24a1e` | `#9a4a00` | `#fdf6ee` | `#9a4a001e` |
| `cyan` | Cyan | `#6fdbe8` | `#04181a` | `#6fdbe81e` | `#00646e` | `#eefcfe` | `#00646e1e` |
| `green` | Green | `#7fe08a` | `#051706` | `#7fe08a1e` | `#256b33` | `#f0fbf2` | `#256b331e` |
| `pink` | Pink | `#f49ac1` | `#1d0711` | `#f49ac11e` | `#96325f` | `#fdf1f6` | `#96325f1e` |

`web/src/lib/accent.ts` owns the id list, storage and the picker's labels; the core's
`accent.rs` owns the ids the API accepts. `globals.css` declares the accent tokens on
`[data-accent=…]` and the room ladder on `:root, [data-accent]`. The ladder repeats on the
subtree because a custom property resolves `var()` where it is declared, so putting
`data-accent` on an Appearance tile gives that tile its own room.

**The Shared Accent Rule.** The accent is one shared property of a space, not a
per-person skin. One owner sets it; every member sees the same state colour.

**The Profile Theme Rule.** A reader may also store a profile accent in **Account
settings**, with a switch for whether it replaces a space's accent. Inside a space the
shared accent wins until that switch is on. Outside a space the profile accent applies as
soon as it is chosen; with none, the room follows the last visited space, so the Spaces
list keeps the room the reader just left; with neither, the default is Lichen. The
preference lives in the accounts database, applies to that reader's screens only, and
changes neither the space's `accent` nor another member's view.

**The One Accent Rule.** The accent marks state and one primary action. It never fills a
large area, never appears twice in a row for two meanings, and never becomes a second
accent. The 12% wash is the only permitted fill; at full strength it is text, a glyph or
the capture circle.

**The Light Is the Same Instrument Rule.** Light mode is not a skin. It swaps the ground
to bone and sets the light hue table, keeps a trace of the same hue in the glass,
darkens the accent for contrast, and keeps every radius, rule, type role and composition.

## Typography

**Display Font:** Maple Mono (fallbacks: ui-monospace, SFMono-Regular)
**Body Font:** IBM Plex Sans Variable
**Label/Mono Font:** Maple Mono

**Character:** One technical face carries the voice: the wordmark, space name, page
title, record title and every identifier, measurement, count and label. IBM Plex Sans
carries every sentence. The result reads as a specimen sheet typed on an instrument.
The web build ships upstream Maple Mono through the fontsource package declared in
`web/package.json`, not the Nerd Font patch, because Lucide draws every pictogram.

### Hierarchy
- **Display** (400, 36px/1.05, -0.03em, mono): the space name, auth and page titles, one
  per screen. Phone: 30px/1.08.
- **Title** (400, 26px/1.1, -0.02em, mono): a record title and a type page's name.
  Phone: 22px/1.15.
- **Heading** (500, 18px/1.35, sans): section headings such as "Properties", "Body",
  "Identity".
- **Body** (400, 15px/1.6, sans): prose and form values; reading measure 65–75ch.
- **Small** (400, 13px/1.5, sans): secondary rows, hints, metadata sentences, errors.
- **Label** (500, 11px/1.5, 0.09em, uppercase, mono): column headers, field labels,
  roles, keys.
- **Data** (400–500, 12px, mono): ids, timestamps, counts; tabular numerals.

**The Mono Is a Voice Rule.** Maple Mono sets display and page titles, the record title
and one pull-quote or empty-state line per surface, at 400 with negative tracking. Body,
controls, tables and prose stay sans. A monospaced paragraph is a defect.

**The Ligatures Stay Home Rule.** The display role sets
`font-variant-ligatures: none`; a title shows the characters it was given.

**The Keys Are Mono Rule.** Identifiers and measurements are mono and tabular;
sentences are sans. The 11px label floor holds: no functional text below 11px.

Coarse pointers raise every input to at least 16px and every control to at least
44 × 44px.

## Layout

The shell floats: an app header inset 8–12px from the top and sides, 64px tall, a
full pill on a phone and 20px rounded from `lg`. Below `lg` it scrolls with the page, so
a phone — and a phone on its side in particular — spends no fixed height on chrome; from
`lg` it sticks while the page scrolls under it. From `lg` the space rail is a glass card
inset from the content edge, sticky under the header. It folds to its icons on request:
208px wide by default, 72px folded, with one 44px control in the rail's header row. Every rail
destination reorders — Overview, Today and Calendar included — while **All spaces** stays fixed
above the list; the order is per reader and space, and a link a later build adds lands beside the
link it ships next to rather than at the bottom. Reordering is a mode with one up and one down
control per link, and after a move both controls rest for a beat so the rows can settle under the
pointer: a second press cannot land on the neighbour and undo the move it followed.
Every destination row, the fixed **All spaces** row and every type row is a frosted-glass
pill on the rail's one recessed tray, so the rail reads as a stack of buttons rather than a
second list of cards. An editor's type row carries its pencil inside that pill at the trailing
edge, as an inset well on the row's own ground, so the row keeps the width of a destination.
A long label truncates inside the tray; it never widens a row past the tray's padding. The
space selector above the list is the same frosted glass, folded to an icon or unfolded to a
full-width select.
Folded, the space switcher is the current icon over the native select, every row is a
44px icon target, names stay in the accessibility tree and in tooltips, and the type list
carries its name and count in the tooltip. The choice is per reader and space; the phone
dock never folds. Width moves over 180ms on a fast-out curve and stops under reduced motion. The content
column is capped at 1400px with 16px side padding on a phone and 32px on a wide screen.

On a phone the dock is a 68px glass pill inset 8px, 12px above the home indicator. It has
three cells: the space destination on one outer edge, a 56px accent capture circle in the
middle, and search on the other. Handedness swaps the outer cells; the raised centre does
not move across a page.

**The Cover Sheet.** A space is a masthead and cards: the icon in a 72px glass tile with
a ~40px glyph and a 22px radius, the name at display size, a factual summary line, the
capture action, and a quick-nav grid of the space's destinations in the rail's own order —
two per row on a phone, four on a desktop, with Capture closing the phone card as a
full-width button. Below: a matte card holding the keyed type ledger; a glass activity card in the
4/12 margin at `xl` (below the ledger under `xl`); a matte graph card under the body; a
colophon line. Cards are siblings with a 16–24px gap, never nested.

The page ends on one footer rule. A page contributes its own line to the shell's footer
through `usePageFooter` — the cover puts its file-backed colophon there, beside the
changelog link and version — rather than printing a second `<footer>` above it.

A ledger row names its type once. The mono key appears only when it differs from
`keyFromName(name)` — a key minted from the name says nothing the name has not said, and
it is Types & properties, not the cover, that teaches it. The count is generic (`4 records`),
never the type's own plural, for the same reason. A type page's masthead follows the same
rule: the key joins the fact line under the name only when it differs from `keyFromName(name)`.

A record's folio deliberately keeps `PLANT · REV 1` even when the key merely spells the
name. There the key is the wiki-link spelling — the word an editor types to link to this
record — and the revision dates the sheet; the folio is disclosure for the id, not a
ledger row naming a type twice.

A type or record without an emoji icon shows its first letter in the display face in the
same icon slot, so two iconless types never render the same anonymous glyph; the neutral
box remains only where no name is available.

The space map offers one view control of its own beside the zoom cluster: a titles toggle,
`aria-pressed`, persisted per reader and per space. Titles on, a phone draws and names the
five best-connected records; titles off, it draws every record as a dot, because the shape
is what the hidden names leave room for.

**The Record Sheet.** One matte card at 22px radius. Inside: an identity band, the
schedule strip, a recessed property tray, the body glass shell, and Links and History as
recessed trays of cards. On a phone the property band follows the schedule and stays
folded to its chevron heading until opened; at `xl` it is the 4/12 margin beside the body.
It holds one matte container per property. On a daily note, the day's outstanding work is its own raised
band above the property band; a day with none has only the property band, so its heading
keeps equal space above and below. Bands, not rules, divide the sheet: property, link and
revision rows separate by space, and the trash action closes on space alone. The clean
`Saved` seal is a small glass pill in the identity band. While dirty, one glass action
row sticks above the dock on a phone; from `lg` the identity band carries the unsaved
count and Save.

**The Journal.** A day is a record whose title is its date (`YYYY-MM-DD`), so its note is
the record sheet unchanged; the journal adds one rail and the day's own margin. The rail
is the shared page header's controls row on a day page: the header carries the day's
weekday title, the rail, and the mono `YYYY-MM-DD` line. On a record page, the same rail
is a glass strip above the sheet, carrying the same weekday title and mono date line as
the unwritten day card, so writing the note changes the sheet below the strip and nothing
above it. The rail is the full inner width on both, in one recessed tray under the title.
Inside it the rail keeps
its three positions — `‹ Sun 22 Nov` at the leading edge, `Today` in the middle,
`Mon 24 Nov ›` at the trailing one — each drawn as a glass pill chip: a lit
`line-interactive` edge, a `raised` fill at 40%, sans with tabular numerals, a raised fill
and a stronger edge on hover, and a 44px target on a coarse pointer. On today the middle
chip is a state, filled with the accent wash; on any other day it is the link back. The
record page's strip holds nothing else: the month the day sits in is the day's parent crumb
in the trail above it, `Space / Journals / November 2026 / 2026-11-24`, and that crumb opens
the month in the Calendar. Neither the page header nor the strip sticks: a record's property
column sticks under the shell header, and a second sticky layer would cover it. A scheduled
record's due date,
a Schedule row's date and the space's Activity all address a day the same way, through
`/daily/<YYYY-MM-DD>`. A day with no note yet is the sheet the note will
become: the same breadcrumbs, the same header, one matte card at 24px, the type's icon and
name at the leading edge of the identity band with a mono `NOT WRITTEN` at its trailing
one, the day as an `h2` in the record's title voice, then the record's own **Body** rule
with its count, one
sentence and one primary pill inside a dashed writing panel — the body's own layer inside
the sheet, the same affordance a calendar's empty day carries. A day whose outstanding
rows exist gives them the record's 4/12 margin under a label-voice heading — **Due today**
when the day is today and **Due that day** otherwise — with a mono count at its trailing
edge and the record's own row grammar beneath; a day with nothing outstanding keeps one
full-width column, because an empty half-sheet reads as a broken layout. Each row carries
the completion verb and the snooze menu for an editor, the same controls the Calendar's day
panel carries. A viewer gets the rows without those controls. The written note is the
record sheet with the same rail above it and the same day band above its Properties, so
only the middle changes when the note is written. While the day's own read is in flight,
the folio says **READING** rather than **NOT WRITTEN**, so a written day is never painted as
empty for a round trip; a failed read is the page's one refusal, with the server's sentence
and Retry. A renamed note, or a record of another type, carries no rail: the grammar is its
type plus a date-shaped title and nothing else.

**The Cover Hero.** A record's cover opens the card inside its padding: a 16:9 image in a
16px inner frame with one hairline, `object-fit: cover`, above the identity band. The
hero is the card's first element and nothing sits over it; the identity band keeps its
own spacing below. Change and Remove live in the record's overflow menu, so the picture
never carries chrome over it. Repositioning trades the hero for the same frame with a
crosshair cursor and the stored centre marked; a click on the picture and the two sliders
below move it, Center returns it to 50% 50%, and Cancel and Done close the editor. The
preview draws the same `object-position` as the gallery tile, so the framing is chosen
where it is seen. The copy is plain: Change cover, Remove cover, Reposition, Center.
An absent cover leaves the card at the identity band; there is no empty placeholder
frame.

**The Attachments Field.** A set of files is one control: a bordered frame holding a
square thumbnail grid for images and a full-width row for every other file, in upload
order. Each image tile carries its own remove control, and the record page offers
Each tile carries the same action pane a gallery tile uses — over a picture it is the
clear photo treatment with the haloed glyph — opening one menu with `Set as cover` and
`Remove`; a single image property carries the same menu beside Replace. The current cover is marked on the
picture itself: a starred `Cover` pill outlined in the space's colour at the tile's
top-left, clear of the action pane at the top-right, so the state reads without a
caption-sized toggle or extra row. Removing a file asks first, in a small inline confirmation with
Remove and Keep, so a stray tap never drops it from the draft. The pane and the action
rows follow the thumb edge — Remove is the row's far end from the hand, and the rows
align to it — and every tile action is 44px on a coarse pointer. `Add files` opens a
multiple picker and the frame also accepts a drop; `Paste` reads the clipboard and
refuses with one sentence rather than failing silently. A thumbnail opens the one
lightbox over the set, at the tile that was touched. In a table cell the same field
stages its edits and commits the whole list once, on `Done`.

**The Lightbox.** One image overlay, and it is the sheet language rather than a second
modal: the ground is the page's own scrim, the picture is bounded by the viewport with its
caption in the sheet header, and the close control follows the pointer floor — 36px on a
fine pointer, 44px when coarse. When the opener passes a set of pictures, the surface is a neutral
grey frosted loupe rather than the space's tinted glass, the picture sits in a fixed
stage, and a previous and next pane of the gallery's own size wraps at its left and right
edges — positions that do not move with the image's own size — while the header carries
a mono `n / count` counter, and the arrow keys step the same set. Escape closes it, focus returns to the image that
opened it, and the page behind does not scroll. A file value is not an image: it downloads,
and never opens this overlay.

**The Calculated Column.** A property the app derives is named for its
kind, never called a generic "calculated" thing. Its chip reads `Formula · Number`
or `Summary · List` in the library, the type editor, the manage sheet and the columns
panel; the ledger's format line carries the same words, and a phone drops that second
line and keeps its glyph pair beside the label instead — the calculated kind's glyph
first, then the format's — with the full spelling as the tooltip.
The value itself is plain read-only data — no input, no hover editor — and the
definition travels with it as a caption under the record field and a tooltip on the
cell. A `list` result prints its labels as one truncated line joined by `, `, with the whole
label in the cell's title, so a cell's height never depends on how many linked records a summary found.
In the forms, Stored, Formula and Summary each carry one sentence saying what the
value is; a formula's help lists every field the type can read with its format and every
function with its signature and one-line job, and a summary offers only the linked
formats its aggregate can read. The result type is static once an aggregate and target
decide it, never a disabled select that looks enabled. On a wide screen the property
create form takes the editor column, so a formula is never written in the list strip.

**The Ledger Table.** A type page is the shared page header and the view's card above one
matte ledger, and neither card opens with a folio: the type's own actions state what the first
card is, and the search is what the second is for. The header is the type's, ordered as it is
read — the identity first (icon, name, the key when it differs from the minted one, record
count, description), then the type's chips and create in the same cluster every page uses:
`Edit type`, `Properties`, then the primary `New …` at the trailing edge. On a phone the create
owns a line and the `Edit type` and `Properties` pair splits the row beneath it; a journal adds `Calendar` beside the
create. A name wider than the identity wraps inside the card; no action leaves the card's edge
to make room for it.
The view's card follows, read in one order: the search in the shared pill frame at the leading
edge, the two doors — `View settings` and `Filter` — in the same frames at the trailing edge,
then the query's own state in a change bar (`View changed` or `Search applied`, with `Reset` and
`Save`) that appears only when there is something to say, then the saved views on the card's
bottom edge. On a phone the search owns a full row and the two doors split the row beneath it.
The doors share every other page's frame and word, and `Filter` keeps a hidden slot for a zero
count so opening its own panel never changes the anchor under the pointer. Both cards scroll
with the page and never park over the ledger's own column labels. Every one of those actions
prints its word at every width: no type-page control shrinks to a bare icon, because an
icon a first-time reader has to guess is a control they do not use. The table lives in a 20px
matte surface card with one border and an 8px frame; the frame holds an 11px inset tray, concentric with the card's inner edge, whose
6px gutter carries the pills, so their rounded ends clear the card's radius on every side. The
tray's body is a stack of row pills, each a surface fill with a hairline border, fully rounded
ends and a 6px gap from its neighbours, so every record reads as its own line the way a nav link
does. The header row, the section
headings and the summary footer are pills on the same tray — raised for the header and headings,
surface for the summary — with the same 6px gap and rounded ends as the records. The header's data columns take the same alternation one step above the surface — raised, then a step toward the inset — while its checkbox, add-property door, tail and action rail stay raised whole; the summary's data columns alternate the same way. Header and summary text sits a hair in from the column rule. A section heading spans the viewport rather than the table, sticking to the leading edge so both of its ends sit on the visible edges at every sideways scroll. The pinned rail
paints its cap on an opaque inset layer, so the columns sliding beneath it never show at the
rounded end. Inside a pill
the data columns alternate between the card's surface and one step toward the inset, keyed to the
data columns in view order (Title is the first), so the checkbox, the add-property door, the tail
and both action rails never shift a band. A pinned column keeps its band and its rule and never
changes fill to prove it is pinned. The hover wash is one ground across the row, and selection,
the marked rectangle and a rule's tone replace the pill's ground rather than tint over it. A header names
its property in the ledger's mono label voice,
starts at the band's top edge on every column, and may wrap onto up to three lines when the
column is narrow, so shrinking a numeric column never costs the name; a name wraps only
between words, and on a phone its column widens to the longest word rather than splitting
it. The full name stays the native tooltip and the sort control's accessible name. The
format line sits on the band's
bottom edge on every column, so every type reads at one height however tall the names are.
It becomes its glyph when the words no longer fit — the calculated kind's glyph first, then
the format's — and keeps the full spelling as its tooltip. The Title column is the table's
built-in text column and names `Text` on the same edge. The card clips the table; the table
scrolls inside it. The
page's Filter never pushes the ledger down: it is an overlay, a glass popover under its own
button on a fine pointer and the shared sheet on a phone, with the header and footer fixed
and the middle scrolling. Everything about the view itself — its columns, its order, its
details and its CSV — is one View sheet, opened from the `View` button beside `Filter` at
every width, so a setting is one tab from the view instead of a chain of popovers. The
sheet names what it edits before it offers a control: the view kind's glyph in a neutral
tile, the view's name in the display voice, and a mono folio of its kind and counts
(`TABLE VIEW · 10 COLUMNS · 1 SORT`). Below it, a recessed segmented strip holds the tabs —
General first, because the sheet is the view's page before it is its toolbox, then Columns
and Sort, a rule before `Save as view` because that one creates rather than edits, Data
last; the sheet opens where the strip starts. The strip is one scrolling row at every width and hugs its tabs; a phone
feathers its ends rather than wrapping a second ragged line, and the selected tab is
scrolled into view. Each tab's body opens with its own heading and one sentence of purpose,
so a panel reached sideways still says where it is. The three panels that edit write as they
are touched and close on a footer line saying so; the two that create or move data do not
claim it.
A sort row is a searchable property picker with its remove on the first line, then reorder,
options and the one-tap `Ascending`/`Descending` segment on the second, the segment outermost
— right in right-handed mode, left in left-handed. Empty placement is in the row's options
menu, and a rule's ordinal leads the row because the first rule decides. A column row pairs
identity with a row menu, hide and position; the name wraps rather than truncating a word
away, and a phone swaps the chip's spelling for the calculated kind's glyph and the format
word, keeping the full spelling as the tooltip. The menu carries `Edit property`, which opens
the shared property editor over the view rather than leaving the table, and, for a text,
select or multi-select column, `Turn into a relation…`, disabled with its reason when the
format cannot convert. A generated schedule column has no property to edit, so its menu
reads `Edit schedule` and opens the type's scheduling block, where the label and the switch
live. The Title row cannot move: a lock marks its slot, and the Title
has no menu because its only setting, its summary cell, is one of the band's own list in the
General panel. The position pill ends the row at the
thumb edge in both modes: it opens a menu of every slot the column can take, so moving it
three places is one choice rather than three taps at a target that moves under the finger.
One search field narrows the shown and the hidden list together, printing `{shown} of
{total}`, and it is the shared quiet row: on the tray's own ground, closed by a hairline,
with `New property` under it.
The General panel is the view's page: its name with `Rename` beside it (and the key only
when the key differs from the name), the default with its state on the heading line, the
kind's own control — board grouping, gallery cover, calendar date — the summary band with
its per-column list behind a 1px rule, and `Delete view` last. Every sheet keeps its own
header, a scrolling body and the safe-area padding; the ledger never moves for any of them.
The query is visible as a chip row under the chrome: one chip per complete condition, the
column in ink, the value beside it, a remove target on the trailing edge, and `Clear all`
at the end; the row scrolls sideways on a phone and never wraps. A condition is a property
first — the searchable picker — and only then an operator and a value, so a half-built row
is a draft that never reaches the query.
The view's details and the CSV panel are page editors, not ledger content: they open
inside the View sheet instead of an inline band that pushes the table down. New view opens
the same glass popover under its circle, and the shared sheet on a phone, so creating one
never moves the records either; the form names what the chosen kind shows and the question
it answers, because a bare "Pivot" or "Tree" does not tell a reader what to expect. A list is a title-led summary, not a squeezed table: the
title line carries the record's due phrase at its trailing edge, and up to four saved
columns (two below the four-fact measure) print as aligned fact columns beneath it, each a
mono label over its value. A count chevron and the row's complete and menu actions close
that facts line, so the controls sit beside the data they act on rather than floating
against the title. The rest fold behind the one disclosure. The first matching rule tints
the row. A tree shares the same summary inside its indent and branch disclosure, keeps the
facts on a wide screen and hides them on a phone so hierarchy owns the row. A cycle sits at
the roots instead of hiding. A timeline is a day ruler: a fixed record column, then a
horizontal scrollport whose 34 px days carry each record's bar, with month bands and day
ticks above and lanes from a select in option order. A pivot is a matrix: one select's
options run down a sticky label column and another's across the header row, both in their
saved order with a trailing No value lane, and a totals row and column summarise the same
rows the table's footer would. Every pivot cell is read-only text, right-aligned in the
mono face. The view tabs
are a recessed segmented track with the active
segment on the accent wash. The strip closes the panel, sitting below the search and tools on the
container's bottom edge, so a view is chosen where the views meet the records. Its two
edge actions are 36 px circles (44 px coarse) on the accent wash: Reorder on the
non-dominant side and New view on the dominant one, both hugging the selector's track rather
than the card's edges, so the three remain one cluster at any width; `ThumbRow` swaps the
circles for left-handed mode while the selector stays in the middle. A
tool's trigger carries the accent wash while its panel is open. A filter panel names what it
matched, offers the schedule's own questions as one-tap conditions and says a chip for each
of them; nothing about it is stored beyond the URL's ordinary filter. The schedule's
questions sit on one raised band, the conditions on a recessed tray, and **Add condition**
closes beneath them as a full-width glass action.

**Views That Answer.** A grouped ledger divides its rows under one select property's options in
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

**The Grid's Selection and Summaries.** The ledger's cells are one keyboard surface: the active
cell carries a 2 px inset accent ring, drawn as a shadow rather than an outline so the sticky
header and the card's clip cannot cut it, and a marked rectangle fills every cell in it with the
12% accent wash. The anchor keeps the ring and the focus cell carries a thinner one; a row
selection and a rectangle may overlay, because each answers a different question and the bar names
the rectangle's size. The selection bar sits in normal flow between the type toolbar and the card,
its count in the mono voice with `Copy`, `Copy as Markdown` and `Clear` as the ledger's small
controls. The summary footer is the table's last row — the header band's raised fill, one cell per
data column aligned by the same colgroup, numbers in the mono tabular voice and labels in muted
ink, one `rule` top edge — sticky to the bottom of the desktop scrollport, and the last row once
the bulk band owns that edge. A footer cell's visible short text is `aria-hidden`, so a screen
reader hears only its full sentence. No new token, motion or material is introduced.

**Numbers and Their Column.** A number sits against its column's right edge, where the digits meet
the eye; every other format keeps the left edge unless the property pins it. The cell's text is the
space's own `Intl` grammar — the currency's prefix or suffix, the property's fixed decimals, its
grouping — never a hand-built string, and the same text is what a copy carries. The header keeps its
alignment so the band above does not move. In the summary footer the total, average, lowest and
highest inherit that grammar, so `Σ $1,204.00` sits directly over the `$602.00` it sums; a column
whose summary cell is blanked leaves the gap in the band rather than shifting its neighbours. The
mono tabular voice belongs to the figure, not to the unit: a currency prefix is set in the same
cell voice, and no new token, badge or chip is introduced for money.

**The Promotion Sheet.** Turning a column into a type is a three-step sheet with the same
header, scrolling body and sticky footer as every overlay: `Target`, `Preview`, `Run`. Target is a
name, plural, icon, relation name, cardinality and an optional text delimiter. Preview is the
server's read — recording and distinct counts, the first twenty values, the views whose columns,
sorts and filters move or drop, and any warning or blocking reason — plus a CSV backup link; it
never writes. Run is a stage list with a checkmark per completed stage, its counts under it, and a
`Retry` that resumes where the run stopped. A request in flight disables the close control; a
failed run can be closed and resumed from the same property. The surface uses the accent wash for
the selected format, the danger edge for blocking and the warning edge for acknowledgement; it
introduces no new material or motion.

**The Property Identity Rule.** A property is named by its accent-coloured title and a
format pill — a mono, pill-shaped marker on the 12% accent wash with the accent edge. The
capture sheet's other fields, the record's property margin, the property list on Types & properties and a
type's member list share it; the record title and the ledger stay ink. In a ledger the
accent marks state — the sorted arrow, the active row, the selection — never the column
label: a header is muted at rest, ink when its column is sorted, and the format key stays
faint mono. In a property row the title leads and the pill trails, the same as the capture
sheet's other fields; a ledger column header stacks the pill under its label because the
column is narrow, and on a phone the ledger drops the pill entirely. The capture sheet's
icon trigger takes the same accent frame, and its `Type` label is accent.

**The Property Sheet Rule.** The sheet that edits a property opens on its identity: the
accent name over the mono key, the two facts that name the file and the column. Below it
the body reads in chapters, each a mono label and, where it earns one, a single sentence:
`Definition` (name, format, options, the calculation), `On this type` (Required and the
starting value), `Display`, `Value rules`, and `Relation` (what it links to, which of those
records count, one-to-one). Rows pair a label with its control in one gutter; groups whose
controls name themselves — a segment, a checkbox, the membership pair — sit flush with
their chapter label, so no group shows an empty column. A group explains itself once: the row's hint never restates the sentence inside the
control. Only the settings that change in use sit in the list; renaming the key and
turning the column into a relation wait under one `More tools` disclosure, and the
delete section stands apart behind an Ember rule with its own consequence and confirm.
The same rule holds inline on Types & properties and in the manage sheet.

**The Property Picker.** Every surface that chooses a property asks one searchable list:
a glass-strong popover under its trigger on a fine pointer, the shared sheet on a phone.
The search field takes focus on open, and the rows are the identity motif — accent name,
faint mono key, format pill — grouped `On this type` then `In this space`, with the
chosen key marked. The active row sits on the accent wash, the arrow keys move it,
Enter chooses it and Escape closes back to the trigger. No native property select
survives it.

**The Cell Editor Rule.** A cell edits in place for text, number, date, datetime, URL,
email and checkbox — the field is smaller than the cell. Select, multi-select, relation
and recurrence need more room and always float: a popover anchored to the cell on a fine
pointer, one sheet on a phone, both opening the same editor body. The cell keeps a
one-line chip while the overlay is open, so the row never grows. The popover is one shell
— glass-strong, a `--color-line-strong` edge (never an accent border), at least 13rem and
the cell's width, at most 22rem and the space the viewport gives it, with its list
scrolling inside and `4px` from the cell, flipping rather than leaving the viewport. It is
portalled, so the card's scrollport and the sticky columns cannot clip or cover it.
Escape cancels and returns focus to the cell in every case. A phone's sheet carries the
property title and record title in its header.

**The Writing Surface.** The body editor is one glass shell: its top row holds the
formatting tools and the Write/Preview switch, and the writing well below it is an opaque
matte inner surface, so prose never sits under a blur. The tools and the switch are
separate parents — the switch is a segmented track on the dominant edge — so the nine
tools keep their own symmetry. On a phone the tools keep two centred rows in their own
parent and the switch sits in a second centred parent beside them, the pair spaced with
`space-around` (five then four tools); a phone too narrow to hold both wraps the switch
beneath the tools. In preview mode the switch stays on the dominant edge alone. From `sm`
the tools take one row and the switch sits at the far end of the shell. While a phone writes, the surface's header is
its own glass pill with `Writing`, `Done` and a separate primary `Save`; Save never sits
among the formatting tools. The toolbar's hover, focus, disabled and coarse-pointer states
are the shared button states. The `/` command list and the `[[` link list are one
`glass-strong` panel with the active row on the accent wash, the same surface as the
command palette. A pasted, dropped or picked image uploads into the space and inserts as
an ordinary markdown image, so the body stays plain text: the preview and the saved record
render it at the body's measure, lazily, and a tap opens the same lightbox over the body's
images. While the bytes upload, one status line above the well says so, and a refusal is
a danger toast naming its file with `Retry` rather than dropping the insert.

**The Capture Sheet.** Every editor sheet groups its controls into raised bands on the
glass rather than loose fields: quick capture puts the icon, title and type on one band, the
required properties on a second, and **Other fields** on a third whose rows are cards in a
recessed tray. A refusing or empty state is one of those bands too, never loose text on the
sheet. The emoji picker bands its search field above the groups and its
custom-emoji footer below; each group's heading is an inset strip, and the grid itself
stays unframed. The command palette and the shortcut reference keep the same rhythm: search
and footer on raised bands, results and shortcut rows in recessed trays.

**The Library.** A quiet page: the shared header over one matte masonry. The header keeps the
toolbar inside its card — the kind switch on the controls row, the type filter beside it, then the
sort select and the name search — so a phone stacks the switch, the filter-and-sort pair and the
search as three full bands instead of a loose toolbar under the glass. Cards sit in a
narrow-column masonry (`columns-2` up to `xl:columns-4`), so pictures of any proportion
keep their own height instead of being cropped into a uniform tile. An image card draws the
512px derived copy inside the card's own corner and prints the name and the records that
use it as chips beneath; a file card swaps the picture for its type glyph and prints the
size. An `Unused` chip marks bytes no record names, and a trashed use reads `In trash`
without navigating. A tinted, untinted and image card share one radius, one hairline and
one caption rhythm; the page never becomes a second gallery.

**Quiet surfaces.** Types & properties, the library, members, settings, trash, the Overview, a journal day,
account settings, All spaces and Changelog share one glass page header and one section rhythm.
The type page shares that header and keeps a second card for its view controls; a record keeps its own sheet.
Sections are matte cards at 22px; the danger section
carries an Ember edge. Space settings carries a third section for the space's attachments:
the used and unused totals in plain figures and the owner's `Collect unused` action.

**The Page Header.** The signed-in pages wear one glass card: the Calendar, the Schedule, the
Overview, a journal day, Types & properties, Library, Members, Trash, Space settings, Account
settings, All spaces and Changelog. It is built from the type page's identity card. The title row
carries the page's mark and its name in the display voice at the type page's own title size, and
one mono fact line sits directly beneath the name — the role, then the count, the zone and today,
or the page's own total. The quiet pages stop there: no sentence explains what the page is, because
the name, the count and the controls say it. A page that must explain a failed address — a day
rendered with a date that does not exist — adds one sentence under that line at a 62ch measure.
The chips and the page's one action share one cluster at the title row's trailing edge, top-aligned
with the name: the range or shape switch, or the tabs, first; then a filter or the door between two
dated pages; all one size and one frame; then the action at the far edge. The switch or tabs read
before the filter and the door, and the door always takes the cluster's last slot, so the Calendar's
`SCHEDULE` and the Schedule's `CALENDAR` land on the same right edge and toggling between the two
pages keeps the pointer on the control. On a phone the card stacks in reading order: the title and
its fact line, then the page's action at the full measure and the thumb edge, then the chips — the
page's pills split their row evenly, each filling its half, and a range or shape switch, or the
tabs, take a full-width track whose segments share it. A filter never pushes the page's own action
down the card. The fact line is the title's, never the card's footer, so the zone, the count and
the session are read as the page's annotation and not as a strip under the buttons. The controls
are one size: each is a pill in the same frame, the frame supplying the height, whether it holds a
range switch, a shape switch, a filter with its count, a tab, a select or the search field, and the
page's action stands at the app's one action height beside them. The action and the chips are
thumb-zone rows: `ThumbRow` puts the cluster at the trailing edge for a right-handed reader and
reverses the DOM order to the leading edge for a left-handed one; on a phone the action leads the
stack and the chips follow. The Calendar and the Schedule keep the card sticky under the shell;
the quiet surfaces let it scroll, so a page's own anchors keep their scroll margin. The type page
shares the header and keeps a second card because its view controls are a second surface; a record
keeps its own sheet; a record's day rail is the same card without a title or fact line.

**The Calendars.** The space Calendar and a type's Calendar are the same matte card with
the same range controls, weekday rule, chip cap and glass day panel. The space Calendar
holds the space's dated layers at two shapes: the month, whose cells carry a `Note` chip
per journal entry and a quiet `N due` margin; and the week, Monday first with the same
chips, rows and actions — two days per row from `md` and seven columns from `xl`, because
a column narrower than a deadline cannot hold a title beside a verb, and one stacked day
per row on a phone. A day's outstanding work is one group in both shapes: a recessed tray
inside the day, one hairline and a `ground` fill a step under the card, its heading in the
label voice with a mono count — `Due` in a week column whose day number already names the
day, `Due today` or `Due that day` in the day panel — and each row the same anatomy, title
first, its type and due phrase in mono, then the completion verb and the snooze menu. The
work is never a run of loose rows between a day's note and the next day's column. In the
week a written day's note is drawn as a control, not a label: a lit `line-interactive` edge
on a raised fill, the record's icon or a document glyph, the word `Note`, and a chevron at
the trailing edge, at least 40px tall and 44px on a coarse pointer. An empty day offers its
write action in that same slot: a dashed row of the chip's width, radius and padding, a
plus and the sentence in the sans control voice, never a small pill floating inside the
column or the panel and never the uppercase label face. One day
panel serves the month: the day's note first, drawn as that same chip, then its outstanding
rows framed as that same tray, then the same dashed row for an editor on a day with no
note. A fine pointer gets it as a glass popover under the cell; a finger gets the app's
one overlay, the shared sheet, with the scrim, the day's date as its title and the shared
close control, so a day is the same small page on a phone as every other sheet. A type's
Calendar remains its saved query over a date property and keeps its own panel. A chip
carries the record's name only, so a narrow cell never trades its title for a hover-only
control; the day number opens the day panel on every pointer, and a row there reads title
first, with its date and due phrase in mono, plus complete and menu actions. The day
panel's own date, a week column's day number and every `Note` chip are addresses: the
first two open the day, the chip its record. Today is never colour alone: the cell's number
is accented and ringed, the word **TODAY** joins it from `sm`, and the week names the day at
every width. On a coarse pointer a month cell's number is a 36px-wide target below `sm`
— exactly its track, because seven 44px targets cannot fit a 320px phone — and the coarse
floor from `sm`; the week's number holds the coarse floor at every width. Neither shape scrolls itself on opening: a
calendar that travels to today loses the place the reader opened it for, so today is
reached only through `Today` in the range controls. The week states that it is reading until
its notes and work settle, and a failed read states the server's sentence with Retry
rather than painting an empty month. The Calendar and the Schedule link to each other
from their toolbars, and that door keeps the reader's position: the two are one place read
two ways, so the page it lands on restores the offset the reader left, holding it while
its own reads fill in and settling for the height the page does have. Every visible
date — chip, day panel, week label, empty state — comes from the shared formatter.

**The Tiles.** A gallery tile is matte at the card radius (18px); its tinted cover is
clipped by that corner, never a square band over a rounded frame. When the view names an
image property or a photo set, or the record carries a cover, that image fills the same clipped frame at
16:9 with the record's stored focal point; the tint remains the fallback. The tile asks for
the 512px derived copy, holds a neutral matte while it loads, and never stretches the
original into the frame; the full bytes are the lightbox's business. The complete and
menu actions on a board card, gallery tile or calendar chip are 32px frosted circles — 44px on
a coarse pointer. On a matte surface the pane is a real piece of glass — the glass fill with a
trace of the space's own colour mixed in, the lit rim and a blur near its own size, with the
space accent on the glyph. On a cover the fill
is dropped — an ink wash over a picture reads as one flat plate and hides it — so the picture
is the material and the glyph carries the contrast: a light mark with a dark halo, which holds
on a bright sky and a dark leaf alike. Under the pointer either pane takes the accent wash
hover, the space's own colour one step up, laid over whichever body it has. The menu a kebab
opens washes the neutral ground behind its own blur, never the themed glass, because a cover can
sit behind it. An image opens the
one lightbox: the picture at reading size, its caption, Escape and focus back on the tile.

**Quiet surfaces.** Types & properties, the library, members, settings, trash, the Overview, a journal day,
account settings, All spaces and Changelog share one glass page header and one section rhythm.
The type page shares that header and keeps a second card for its view controls; a record keeps its own sheet.
Sections are matte cards at 22px; the danger section
carries an Ember edge. The signed-out screen is a glass top bar, the form, and a glass
margin panel explaining the file-backed model.

Spacing uses one 4px scale: `--space-1` 4, `--space-2` 8, `--space-3` 12, `--space-4` 16,
`--space-5` 24, `--space-6` 32, `--space-7` 48, `--space-8` 64. Tight groups use 4–8px,
a label group 8px, fields 16px, sections 32px, page bands 48–64px. More space above a
heading than below it. A control that must stay compact may use the 6px and 10px
half-steps; no section, band or card gap does.

## Materials and elevation

| Material | Fill | Edge | Depth | Where |
|---|---|---|---|---|
| Glass | `--color-glass` | `--color-glass-edge` | blur 24px, saturate 150%, `--shadow-float` | header, rail, dock, menus, save row, bulk bar |
| Glass strong | `--color-glass-strong` | same | blur 18–20px, saturate 160%, `--shadow-float` | sheets, palette, menus, toasts |
| Matte card | `--color-surface` | `--color-line` | none | ledger card, record sheet, table card, sections, each property container |
| Field | `--color-raised` at 40% | `--color-line-interactive` at 70% | none | every input, select and textarea |
| Raised band | `--color-raised` | none | none | record schedule, the daily card |
| Inset band | `--color-inset` | none | none | table header, recessed code, member, invite, column, property, manage, type, filter-rule, sort-rule, link, revision and trash lists |

**The Edge or the Cards Rule.** A matte card declares one hairline and no shadow. A glass
panel declares one lit edge and one ambient shadow. Never both a wide shadow and a drawn
card border on the same matte surface.

**The Tray Is a Well Rule.** A tray that holds item cards is always inset, on a matte card
or in chrome, so the cards read the same in both schemes and at every width. A band that
groups text or controls is raised. The direction never follows the base: the tray is always
a step down, the band always a step up.

**The One Search Row Rule.** A list filters through one quiet row on its own ground — a
magnifier, the query, and the match count, closed by a hairline — whether it sits on a page,
in a tray, in a sheet or under a picker. The action that grows the list (`New property`,
`Add condition`) sits under that row, not beside it. A search that is the surface's primary
input or a toolbar control keeps its own frame: the palette, the icon picker, the table and
library toolbars, and a field's own editor.

**The Card or the Grid Rule.** An item you manage one by one — a type, a property, a column,
a member, an invite, a filter condition, a sort rule, a link, a revision, a trashed record —
is a `--color-surface` card in an inset tray, with its name, its format or role, and its
actions on one row. A set you compare by column keeps its ledger: the record table, the
schedule list, the calendar, a pivot, the space index. Cards never appear inside a data
grid, and a grid never sits inside a tray.

**The Radius Family Rule.** Pills (`999px`) are only for actions, segments, chips, the
dock and status seals. Inputs, small wells and a card that sits in a tray use 12px;
section cards and the record 18–22px; sheets 28px. A single control never mixes corners.

## Controls and states

- **Button.** Pill, 40px at rest and 44px on a coarse pointer. Primary is the accent fill
  with accent ink and a soft neutral drop; ghost is a translucent raised fill with a field
  edge; quiet is a glyph or a word with no frame until hover; destructive is Ember text
  and edge. Every button has hover, active, focus-visible, disabled and loading states.
- **Icon button.** A 40px circle (44px coarse). `glass` carries the frosted fill and lit
  edge; `quiet` is a bare glyph; `accent` is the capture circle. Active adds the accent
  wash and accent-on-wash text.
- **Field.** 12px corners, translucent raised fill, 70% field edge, accent focus border
  plus a 2px accent ring at 3px offset. Placeholder is faint. Invalid is Ember in both
  border and message.
- **Segmented control.** A pill track on a translucent surface with a 4px inset; the
  active segment is a pill on the accent wash, never a sliding animation the user must
  wait for.
- **Menu and popover.** Glass-strong panel at 18px, 6px inset, 10px rows, the accent wash
  hover on the highlighted row. The trigger is a pill with a field edge. The menu a card
  pane opens is the exception: it washes the neutral ground at 62% so a cover behind it
  cannot take the text away.
- **Sheet and dialog.** One glass-strong panel at 28px, a 20px blur, and a scrim that only
  blurs 5px and dims to 55% (80% in light) — no colour fill, so the page stays
  recognisable around and under the material, a 240ms rise from 18px, one close control (a 36px circle, 44px
  coarse) on the handed edge. The phone sheet floats 8px from the side and bottom edges. The
  space sheet fills the height between its safe insets; its list scrolls and its
  Keyboard shortcuts footer stays pinned. The
  identity line names what is being edited — its accent name over its file key — and a form
  that saves from a sheet puts its action row in the panel's footer: one opaque strip with a
  top hairline, never a second glass card floating over the form.
- **Toast.** Glass-strong at 18px with a mono action; the stack sits above the dock. A
  refused **action** — a cell write, a record save, an upload, a bulk edit, a view or a
  membership write — is a danger toast that stays until dismissed, so the row, panel or
  field never grows under the pointer. Field validation, a failed read with its Retry, a
  CSV or per-file report and the stale-revision choice stay in place, because the error
  belongs to that control or must outlive a toast.

**Every State Is Visible.** Hover, focus-visible, active, selected, disabled, loading,
empty, error and read-only are defined once in `web/src/components/ui/controls.tsx`,
`web/src/components/ui/sheet.tsx` and `web/src/components/ui/toast.tsx`. No page defines
its own button or input. A control with no focus-visible replacement is a defect.

### Rules on a value

A property states its rules once — a bound, a pattern, uniqueness, one link per target — and
every surface that writes a value holds to them without changing its shape. A refused value
keeps the cell's editor open on what was typed and says the rule in a danger toast
(`must be at least 0`, `must match …`, `code must be unique; A-1042 is already on
"Fiddle-leaf fig"`), so a row, a panel or a record never grows under the pointer. A
one-to-one relation names the record that already links the target.

A membership's default is a value the capture field already holds, with Clear beside its
label, rather than a hint that looks empty. A member reads as the person's name in one chip
while the id stays what the column stores; someone who left the space is listed under
**Missing member** by their id and is never rewritten. Under a table, the footer's scope
sentence says when its summaries cover only the rows on screen.

## Motion

One ease (`--ease-out`, `cubic-bezier(0.16, 1, 0.3, 1)`), three durations (120, 180,
240ms). Sheets rise 18px with their glass already in place — never a fade, which would
let the frosted face arrive after the panel; popovers fade with a 6px rise; palette
results fade and move 4px; toasts rise 6px; the dock's active seal changes colour, never
geometry.
Nothing animates layout, table rows, prose or scroll. Under
`prefers-reduced-motion: reduce` every entrance is instant and colour feedback stays.

## Handedness

Handedness is the device in the hand, not the desktop. Below `lg`, the next
thumb action sits on the chosen edge and the most-used action sits nearest it:
dialog and sheet closes, action rows, the save row, card and attachment menus,
gallery and board action corners, the calendar's day panel, pagination and the
dock's outer destinations. `ThumbRow` reverses the DOM so paint, Tab and
screen-reader order agree, and `useThumbHandedness` holds every one of those
surfaces to the phone shell. From `lg` the preference is inert: the desktop
keeps one layout, and `ThumbRow` renders its canonical order.

Reading order never moves: page headers, prose, table columns, graph nodes and
settings rows never mirror. The dock's capture circle stays centred in both
modes. A destructive confirmation puts the safe action at the thumb edge and
the destructive one a slot inward.

## Accessibility and inclusion

The contrast floor is 4.5:1 for body and metadata text on the ground, the four matte
steps, the accent wash and the glass composite at the lightest point of the gradient —
including glass lifted by a bright cover, which is why chrome text has its own step.
`web/src/lib/accent.test.ts` enforces the accent, on-wash, ink-on-wash and glass pairings. Focus
is always visible with a 2px accent ring at 3px offset. Every icon-only control has an
accessible name. The 11px label floor, the 44px coarse target and the 16px coarse input
are non-negotiable. Any state shown by colour is also legible as text or a shape.

## Don'ts

- **Don't** blur a table, a record body, a property grid, a form or prose.
- **Don't** put a glass panel inside another glass panel; nested cards are a defect.
- **Don't** add a second accent, a gradient to a component, a neon glow or a decorative
  halo. The only gradient is the page's top light.
- **Don't** use glass as a way to avoid choosing a layout; every glass surface has one
  job and one edge.
- **Don't** animate layout, tables or prose; only transform, opacity, colour and the
  sheet's rise explain a change.
- **Don't** turn the product into a travel app: no photographic covers, mascots,
  illustrated empty states or playful colour.
- **Don't** replace the type voice: Maple Mono and IBM Plex Sans stay.

## Surface record

Every signed-in surface consumes the foundation: the floating header and rail; the phone
dock and space sheet; the cover sheet; the record sheet and its save row; the journal day,
its rail and the day card; the ledger
table, view tabs, filter/sort bars and bulk bar; the command palette, capture, shortcuts,
sign-out and icon sheets; the schedule list, the space calendar's month and week; the record's attachment set, the
space library and the storage section of space settings; Types & properties, members, settings,
trash, account settings, auth, join, changelog and not-found. The Changelog page follows the
inset grammar: each release is a matte card whose sections sit in a recessed tray as surface cards,
and an older flat change list is a tray of surface rows; the versions index is a glass card with
its links in a recessed tray of glass pills. The shell owns the one
footer rule; a page's line joins it through `usePageFooter`. The accent picker and the
file-backed colophon are unchanged in meaning.
