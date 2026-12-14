# thing-engine

Build an Anytype-inspired knowledge/tracking app: the end user defines their own **types** and
**properties**, creates **records** (objects), tracks them over time, and shares a **space** with other
people who see changes live. It must be legible to someone with Excel/database literacy but no coding
background — Type = table, Property = column, Object = row, Value = cell, with the Excel model made
powerful instead of restrictive. It eventually replaces the user's two existing solo projects
(`plant-tracker`, `chore`); M1 touches neither repo.

Working name is **thing** (lowercase, like the user's `chore`). The directory is
`/home/talon/Code/active/thing`. Renaming later is a find/replace over `thing`/`THING_`/`thing-core`/
`thing-server` and the container name.

## Locked decisions

Binding for every milestone. Do not re-open any of these during implementation.

1. **Rust core, one implementation, reused.** A pure `thing-core` crate holds the domain model,
   validation, query engine and file format. `thing-server` is the I/O shell. Later binaries (Tauri
   desktop, CLI, MCP server) link the same core.
2. **Markdown files on disk are the canonical store.** One object = one `.md` file with YAML
   frontmatter. The server keeps a rebuildable in-memory index. No Postgres, no content database, no
   ORM. Backups, grep, git, diff and export come free from the filesystem.
3. **Accounts live in one SQLite file** (`rusqlite`, `bundled`). Users, sessions and invite codes are
   infrastructure; they never hold space content.
4. **Web first.** Axum server serving a React 19 SPA. A Tauri desktop shell is a later milestone that
   wraps the same SPA bundle and adds a local space directory.
5. **Frontend stack:** Vite 8 + React 19 + Tailwind v4 + Base UI, TanStack Query for server state,
   Vitest + Testing Library.
6. **Many spaces per deployment**, joined by invite link, with three roles (`owner`, `editor`,
   `viewer`).
7. **Read-only history in M1:** every write appends a revision you can read; restore/undo is a later
   milestone.
8. **One markdown body per object.** Properties carry the structure; the body carries the prose.
9. **Identity is a UUID; keys are readable slugs.** Object identity lives in frontmatter as a UUIDv7,
   so renaming, retyping or moving a file never breaks a link. Property and type keys are lowercase
   slugs, unique per space, and are what frontmatter stores — never a display name, never a minted
   hex id. Display names are editable without touching data.
10. **One spelling for everything.** One filter format (JSON), one empty-value representation (key
    absent), one way to address an object (UUID). No parallel grammars, no aliases, no compatibility
    shims.
11. **Sessions are cookies.** No CORS, no token headers in the browser: dev proxies the SPA to the
    server, prod serves the SPA from the server. Same origin, always.

## Roadmap

M1 is specified in full in [`docs/plan/m1-engine-core.md`](plan/m1-engine-core.md), M2 in
[`docs/plan/m2-scheduling-recurrence.md`](plan/m2-scheduling-recurrence.md), M3 in
[`docs/plan/m3-views.md`](plan/m3-views.md) and M4 in
[`docs/plan/m4-everyday-usability.md`](plan/m4-everyday-usability.md). M5 is specified in
[`docs/plan/m5-search-links-writing.md`](plan/m5-search-links-writing.md) and is landed at
workspace `0.5.0`. M1–M5 are landed; M1 is
deployed and M2–M5 are not. M4 is complete: checkpoints 1–13 are committed at workspace `0.4.0`.
The patch after it, v0.4.1, is implemented in
[`docs/plan/m4.1-follow-ups.md`](plan/m4.1-follow-ups.md): checkpoints 1–8 are committed at
workspace `0.4.1`, and the format is schema 4 for record icons, the shared space accent and the
schema-5 future-version fixture. The phone patch, v0.4.2, is implemented in
[`docs/plan/m4.2-mobile-craft.md`](plan/m4.2-mobile-craft.md): checkpoints 1–8 are committed at
workspace `0.4.2` with no route, format, server field or dependency change. The touch patch after
it, v0.4.3, is implemented in
[`docs/plan/m4.3-touch-follow-through.md`](plan/m4.3-touch-follow-through.md): checkpoints 1–6 are
committed and checkpoint 7's version and docs are written at workspace `0.4.3`, again with no
route, format, server field or dependency change; its physical-iPhone pass is the only open item.
The next follow-up, v0.4.4, is implemented in
[`docs/plan/m4.4-usability-sweep.md`](plan/m4.4-usability-sweep.md): checkpoints 1–9 are committed
at workspace `0.4.4`, again with no route, format, server field or dependency change; its
physical-iPhone pass is still open. The schedule follow-up, v0.4.5, is implemented in
[`docs/plan/m4.5-schedule-views.md`](plan/m4.5-schedule-views.md): checkpoints 1–6 are committed at
workspace `0.4.5` — list and calendar views over one agenda read, a range and type filter,
remembered horizon/month carried in the URL, and snooze for a record — with no saved space-level
views and no format change; one object sub-route is new. Its device pass had emulation only, and
the physical-iPhone gate stays open. The search, links and writing milestone, v0.5.0, is implemented
in [`docs/plan/m5-search-links-writing.md`](plan/m5-search-links-writing.md): search every live
title and body from the command palette through a derived in-memory inverted index and one new
route, with snippets and server order; `[[Type/Title]]` body links whose type/title resolution,
outgoing links and relation/mention backlinks are exposed on the existing record read through
`with=links`; a textarea writing surface with a toolbar, shortcuts, list continuation, `/`
commands, `[[` autocomplete and a split live preview; a Links panel on every record; and a
deterministic local and whole-space graph drawn as plain SVG over that same read. Checkpoints 1–8
are committed at workspace `0.5.0`; `FORMAT_VERSION` stays `4`, no object frontmatter key is added,
and no dependency is added. Its device pass had emulation only, and the physical-iPhone gate still
precedes any keyboard claim. The trust patch, v0.5.1, is implemented in
[`docs/plan/m5.1-craft-and-hardening.md`](plan/m5.1-craft-and-hardening.md): a component-test layer
over the real editor, palette, links panel and rename flow; a seeded audit with a written defect
ledger; `links_to` on the existing record read, with a `Links to` group and local graph edges in
both directions; search results that carry `?q=` to the record, mark the matched sentence and scroll
it into view; an H1–H3 heading menu, paste-link, preview-tap-to-write and create-from-`[[` editor
actions; and a previewed rename repair that rewrites only the mentions that resolved to the record
before the rename, skipping and reporting stale sources. Checkpoints 1–6 are landed at workspace
`0.5.1`; `FORMAT_VERSION` stays `4`, `with=links` is the only API addition, and there is no new
route or dependency. Its device pass had emulation only, and the physical-iPhone gate remains open.
The visual refresh, v0.5.2, is implemented in
[`docs/plan/m5.2-visual-refresh.md`](plan/m5.2-visual-refresh.md): a type, colour and state
foundation with Maple Mono as the display and mono voice; a cover-sheet space home with a type
ledger, a recent-writes margin over one new space activity read, and the whole-space map; a
specimen-sheet record with a sticky property margin and one date grammar; ledger tables and views;
one command surface for palette, capture, sheets and confirmations; a phone shell with a floating
dock and a quiet save state; shared headers and ledgers on the quiet surfaces; and the Night Glass
material pass — frosted chrome over matte data, circular actions and pill controls. Checkpoints 1–11
are landed at workspace `0.5.2`; `FORMAT_VERSION` stays `4`, no route, permission or editor command
changes, and no dependency is added beyond the font swap. Its device pass had emulation only, and
the physical-iPhone gate remains open. The next milestone starts its own `docs/plan/mN-*.md`,
written the way these were. M6–M14 are recorded here so the format does not
need reshaping later; each carries its decisions already made. M6.2's workspace UX patch landed as
`0.7.1`; its spec is at
[`docs/plan/m6.2-workspace-ux.md`](plan/m6.2-workspace-ux.md). M8 landed as `0.8.0` with schema 7;
its spec is at [`docs/plan/m8-computed-properties.md`](plan/m8-computed-properties.md). The M8.1
grid-interaction patch landed as `0.8.1`, also at schema 7, with no format, route or dependency
change; its spec is at [`docs/plan/m8.1-grid-interaction.md`](plan/m8.1-grid-interaction.md).

**Revised 2026-12-14 (0.10.0 landed):** view model depth ships at workspace `0.10.0`, schema 9.
List, pivot, tree-over-a-self-relation and timeline views join table, board, gallery and calendar,
with grouping on table and list, saved tone rules, row height and pinned columns. A per-type record
layout, a relation preview property and saved cross-type queries stored as `queries/<key>.yml`
land with a Queries page and palette lookup. The seed builds one view of each new kind and one
saved query. Nothing is deployed, and the physical-iPhone gate remains open. Spec:
[`docs/plan/m10-view-model-depth.md`](plan/m10-view-model-depth.md); the notes are the `0.10.0`
entry in `web/src/content/changelog.ts`.

**Revised 2026-12-01 (M10 planned):** the view-depth milestone is specified at
[`docs/plan/m10-view-model-depth.md`](plan/m10-view-model-depth.md) — eleven checkpoints at
workspace `0.10.0` and on-disk schema 9. It adds four view kinds (list, pivot, tree over a single
self-relation, timeline), grouping on table and list, saved conditional-formatting rules, row height
and pinned table columns, a per-type record layout, a relation preview property and saved cross-type
queries stored as `queries/<key>.yml`. Grouping, pivot, tree and timeline compute over the existing
flat rows read; only the queries get a new server surface. No product code has changed yet.

**Revised 2026-11-30 (0.9.5 landed):** a shell and calendar patch, web only, schema 8 unchanged.
The Calendar page sizes its six weeks to the viewport so a month reads at a glance, and declines
on a phone too short for six 64px rows. All spaces moves its create form into the shared sheet
behind a header action, Types & properties prints the same filled create as every page, a phone's
board says its lanes scroll, and gallery tiles lead with the record title while a text cover reads
as a caption. The shell fixes the phone dock's and sheets' lateral safe areas, restores the accent
text on compact primary buttons (the class merger filed the theme's size steps as colours), widens
calendar day numbers to 44px from 390, feathers the saved-view strip, keeps keyboard focus through
a reorder hold, and names the rail and the overdue badge for screen readers. No format, route or
dependency change; the notes are the `0.9.5` entry in `web/src/content/changelog.ts`.

**Revised 2026-11-27 (M9.5 planned):** the last `0.9.x` before M10 is an access and UX patch at
`0.9.4`, not a model change. Types and properties get one plain-language front door — the surface
is named **Types & properties**, `?new=type` and `?new=property` open focused create forms, and the
home, rail, phone sheet, palette and settings all lead to it. A rail type row gains a pencil to its
editor, the rail and sheet Types headers gain **New type**, and the schema tabs follow the keyboard
pattern. The same pass fixes the audit's vocabulary and state defects (props, lone Manage, the
duplicate Members id, the palette's no-hit grammar) and gives the product a real favicon and install
identity: a 2 × 2 ledger mark in the accent, a theme-aware SVG, apple-touch and manifest raster
icons. Workspace `0.9.4`, space schema 8 unchanged, web only: no format key, no server route, no
dependency. Spec: [`docs/plan/m9.5-types-and-ux.md`](plan/m9.5-types-and-ux.md).

**Revised 2026-11-23 (M9.4 landed):** daily notes ship as `0.9.3`, the last content `0.9.x` before
the access patch at `0.9.4`. The
day is the URL (`/daily/<YYYY-MM-DD>`), a day strip with `‹` / `›` / Today and the `[` / `]` / `t`
keys sits on every daily record, and `/calendar` lays the space's month or week out over the
existing `MonthGrid`, marking written days and the scheduled rows still outstanding each day. Only
today is created by arrival; every other day is offered and written by a click. The Schedule keeps
its list, and the old journal-month and schedule-calendar addresses redirect to the Calendar.
Workspace `0.9.3`, space schema 8 unchanged, web only: no format key, no server route, no
dependency, and the Calendar's month is one ordinary list read over a `title` range. Spec:
[`docs/plan/m9.4-daily-notes.md`](plan/m9.4-daily-notes.md).

**Revised 2026-11-23 (M9.3 landed):** Night Glass themes ship as `0.9.2`, and daily notes add
`0.9.3` as the last content release before the M9.5 access patch at `0.9.4`. The neutral ladder — ground, matte surfaces, lines, text,
glass fills — used to ship as one green literal set, so the accent a space chose only tinted
selection. M9.3 rotates the whole ladder to the space's accent hue at fixed lightness, so the room
and its frosted chrome take the space's light; six curated hues, Lichen pinned to today's green-black
so the default space does not move. Account settings also gain a profile theme with a switch for
using it in every space. Workspace `0.9.2`, space schema 8 unchanged, web, accounts and docs. Spec:
[`docs/plan/m9.3-night-glass-themes.md`](plan/m9.3-night-glass-themes.md).

**Revised 2026-11-11 (M9 merged):** table presentation was requested as its own `0.9.0` milestone,
but `0.9.0` was already held for property model depth. Rather than renumber M10–M14, M9 now carries
both halves on one schema bump: presentation first (the `display` block, the view's summary-band
switches), then the property-depth list unchanged. M10 keeps view depth and loses only "persisted
aggregations", which the band's switches now own. Spec:
[`docs/plan/m9-property-depth-and-presentation.md`](plan/m9-property-depth-and-presentation.md).
M9's presentation half landed as `0.9.0` at schema 8, and the depth half (checkpoints 7–12) as
`0.9.1`, with the `m9.2` one-property-sheet patch folded in before its release.

**Revised 2026-11-11:** milestone numbers now equal the workspace minor: computed properties is
**M8** (`0.8.0`), the inserted patches are M8.1–M8.5, property model depth is M9 (`0.9.0`), view
model depth is M10 (`0.10.0`) with M10.1–M10.2, the agent surface is M11, collaboration is M12,
forms and public sharing are M13, and the desktop shell is M14. History depth is absorbed into
M8.2; there is no separate history milestone. Revision notes dated before this one keep the labels
they were written with.

**Revised 2026-11-10:** M6.2 landed as workspace `0.7.1` with `FORMAT_VERSION` still `6`. It
changed the surfaces computed properties will use — the property picker, the property sheet, the
schema tabs and the staged column promotion — without changing the format. Computed properties
(M7) remain the next model change.

**Revised 2026-11-08:** the workspace UX patch (M6.2, v0.7.1) lands before M7. It changes the
surfaces computed properties will use — the property picker, the property sheet and the schema
tabs — without changing the format. Computed properties remain the next model change.

**Revised 2026-11-07:** the remaining milestones were renumbered ahead of M6.1's release.
Computed properties lead (M7), then the agent surface (M8) and history depth (M9), with the desktop
shell last (M10): computed values change the format and every rendering surface, so they land before
the model is copied into another binary, and desktop waits until the format has stopped moving.

**Revised 2026-11-02:** M5 shipped as v0.5.0 with the space graph included; the roadmap's
"on-disk inverted index" wording is corrected to the derived index over the markdown files. The
plan's `0.5.1` space-graph split is not used.

**Revised 2026-11-01:** v0.4.5 ships snooze as a sixth checkpoint, ahead of its release step, so a
record can be put off for 1–90 days without a hidden-until field; the milestone gains one core
function and one object route, and still no format change.

**Revised 2026-10-28:** v0.4.4 (usability sweep) and v0.4.5 (schedule views) are recorded after
v0.4.3; M5 now includes the markdown writing surface and may split the space graph to `0.5.1`.

**Revised 2026-10-21:** scheduling stays first, but email delivery is out; the source-specific
`plant-tracker`/`chore` importers are dropped in favour of generic CSV, and views plus everyday
usability move ahead of search.

- **M1 — Engine core.** **Landed and deployed** as `v0.1.0` — checkpoints 1–14 are implemented:
  spaces, members, invites, roles, auth; user-defined types and properties; object CRUD with a
  markdown body; the live per-type table view with filters and sorts; read-only history; trash;
  external file edits noticed and reflected; a seed script; CI; container. The deployment is
  complete; host-specific steps are kept outside this repository.
- **M2 — Scheduling and recurrence.** **Landed** (workspace `0.2.0`, not yet deployed); spec:
  [`docs/plan/m2-scheduling-recurrence.md`](plan/m2-scheduling-recurrence.md). Checkpoints 1–8 are
  implemented: format schema 2; the calendar-day schedule engine; per-type schedule vocabulary;
  Complete with a `complete` revision and optional undo; the agenda API and Schedule page; an
  in-app overdue badge; and timezone pickers on creation and settings. A type declaring
  `schedule: true` gains implicit `due_date` (date), `recurrence` (recurrence) and
  `last_completed_at` (datetime), without writing property files. Recurrence = `days` | `weekly` |
  `monthly` with the chore-proven clamping rules (weekday `0`=Sun…`6`=Sat, month day `1–31` clamped
  to the month's last day); due/overdue are **calendar days in the space's IANA timezone**, never
  elapsed hours; a late completion re-phases from the day it happened. Reminders are **in-app
  only**: an overdue badge and a due-today/upcoming surface. No email digest, push notification or
  background notifier in this milestone; if those return, they get their own milestone and the
  slot-not-timer design.
- **M3 — Views.** **Landed** (workspace `0.3.0`, not yet deployed); spec:
  [`docs/plan/m3-views.md`](plan/m3-views.md). Checkpoints 1–8 are implemented: format schema 3
  with an ordered `views` list and one `default_view`; four kinds (`table`, `board`, `gallery`,
  `calendar`); per-view filter, sorts, columns and table widths; kind-specific `group_by`, `cover`
  and `date_property`; create, rename, reconfigure, delete and choose-default over the API and in
  the SPA; a view switcher and `?view=` URL selection; immediate layout writes for editors and
  explicit **Save view** for filters and sorts. A view is the type's own saved query, not a
  separate object kind; cross-type and per-user views are not in this milestone. A schema-1 or
  schema-2 type file still loads as one `all` table view and its next write upgrades it.
- **M4 — Everyday usability.** **Landed** (workspace `0.4.0`, not yet deployed; checkpoints 1–13
  implemented); spec:
  [`docs/plan/m4-everyday-usability.md`](plan/m4-everyday-usability.md). Quick capture from anywhere
  (type picker, required properties, create-and-open), a command palette (Cmd/Ctrl+K) over spaces,
  types, records and actions, keyboard navigation and shortcuts, duplicate and move-to-trash actions
  with an undo window, multi-select and bulk edits in the table, table paging, recent items, in-place
  onboarding empty states, and responsive/touch polish. CSV import and export for any type lands
  here: it is the migration path that does not depend on a particular source application. The
  milestone also carries the UX floor the rest depends on: one space layout route, draft-safe
  navigation, local retryable write errors, truthful list state, route focus/titles, contrast and
  touch rules; the existing invite/member and type/property-delete routes gain their UI; and a
  browser-local, per-user, per-space highlight accent (lichen, yellow, orange, cyan, green, pink)
  is chosen in Settings. Phones get a bottom nav drawer within thumb reach, no keyboard-only
  affordances on screen, and a compact table whose row actions fold into a menu so property columns
  stay reachable; timestamps render in the space's zone.

  **v0.4.1 — everyday-usability follow-ups.** **Landed** (workspace `0.4.1`, not yet deployed;
  checkpoints 1–8 implemented, schema 4); spec:
  [`docs/plan/m4.1-follow-ups.md`](plan/m4.1-follow-ups.md). The patch after 0.4.0 collects the
  friction found in daily use: the handedness work deferred above plus the table, rail and header
  fixes below.

  - **Left/right-handed mode.** A browser-local preference. v0.4.0 assumes a right thumb and puts
    compact-editor commits at the right edge, which fixes the immediate friction; a real handedness
    mode must flip every thumb-zone surface together — the mobile bar and its sheet, action rows,
    toasts, row menus and the record save bar — and be verified in both modes. A partial flip is
    worse than a right-handed default, so it is not a 0.4.0 patch.
  - **Add columns from the table.** The table's trailing column header (and the column panel)
    offers **Add property**: choose an existing property the type does not yet carry, or create
    one inline with a name and format. The property is added to the type and to the current view's
    columns without leaving the table, and its cells are editable in place. Reuses the property
    and view APIs, writes like any other schema edit, and stays editor-only.
  - **Advertise `C` on Capture.** The `c` binding already fires on every space surface and the
    header button carries `aria-keyshortcuts="c"`, but only Search (`⌘K`) and Shortcuts (`?`) show
    a keycap. Add `C` so the existing binding is discoverable.
  - **Align the header actions to the rail.** On desktop the Capture / Search / Shortcuts cluster
    hugs the far right of the header while the page below is a rail-plus-content grid. Left-align
    the cluster to the rail's right edge so the header and the page share one grid.
  - **Types below the rail links.** In the desktop rail and the mobile sheet, move the type list
    under All spaces, Overview and the utility links, so the links stay above the fold as a space
    accumulates types.
  - **Dashboard type rows on phones.** The row carries name, key, SCHEDULED and two counts on one
    line, so the name collapses to about five letters. On narrow screens drop the key and the
    counts — keep icon, name and SCHEDULED — and give the name the row's width.
  - **Confirm sign out.** Header Sign out ends the session on the first click. Put a blocking
    confirmation (Cancel / Sign out) in front of it and say that an unsaved draft will be lost.
  - **Columns out of the kebab.** Column visibility and order are reachable only from the
    "More view actions" popover today, so the control reads as overflow plumbing. Give Columns a
    first-class toolbar button beside Filter and Sort, with the shown-column count, and keep the
    panel it opens.
  - **Select options stay on screen.** A select cell's option list is an absolutely positioned
    panel inside the table's `max-h-[70vh] overflow-auto` scroller, so it is cut off on the last
    rows. Portal the list and flip it above the cell when the space below is short, keeping
    type-to-filter, create-option and keyboard selection intact.
  - **Sort arrows say what they mean.** The column header's arrow does not communicate the active
    order reliably. Make ascending and descending unmistakable and keep the glyph, `aria-sort` and
    the Sort panel agreeing with the row order the server returns, checked on text, select and
    date columns.
  - **Select columns sort by option order.** A select or multi-select sorts its values as text
    (`value::compare` compares the keys), so a column of Kitchen, Study, Balcony comes back
    Balcony, Kitchen, Study. Sort by the option's position in the property definition instead,
    including multi-select (first differing option), and re-sort when the options are reordered;
    keep empty placement and direction unchanged.
  - **Record icons.** Objects carry no icon today; only types and spaces do. Add an optional
    `icon` to the object frontmatter (object schema 4, absent means none), reuse the type icon
    picker and emoji catalogue, and show it in the record header, table title cells, space-home
    recents, search/palette results, board cards, gallery tiles and the trash. Objects without an
    icon keep the current layout, and the icon write goes through the normal record PATCH.
  - **A shared space accent.** The accent now lives in the space (`accent` in `space.yml`,
    alongside name, icon and timezone) and is set through the owner-only space PATCH with the usual
    `space.updated` broadcast; every client applies it, so one owner's choice reaches every member
    without a reload. The v0.4 browser-local choice is read once to seed a space for an owner, then
    deleted; a non-owner's old value is never used. The six contrast-tested presets are the whole
    set, and an unknown id is a `422` field `accent`.

  **v0.4.2 — mobile craft.** **Landed** (workspace `0.4.2`, not yet deployed; checkpoints 1–8
  implemented, schema 4); spec:
  [`docs/plan/m4.2-mobile-craft.md`](plan/m4.2-mobile-craft.md). A second patch about the phone,
  written from measure-not-guess evidence on a seeded instance: one sheet geometry driven by
  `visualViewport` keeps every overlay above the on-screen keyboard and makes the `env(safe-area-*)`
  insets real; the palette raises the keyboard on the first tap; saved column widths become
  literal, so a drag moves the column under the finger and no neighbour; the phone table pins its
  title, reads at 104 px per property column, and scrolls in one scroller; the type and record pages
  put content before chrome; and every surface meets the 44 px target and 16 px input floor. No
  route, format, server field or dependency changes. The physical-iPhone keyboard gate remains
  open; Android has emulation only (§1, §8).

  **v0.4.3 — touch follow-through.** **Implemented** (workspace `0.4.3`, not yet deployed;
  checkpoints 1–6 landed and checkpoint 7's version and docs written, schema 4); spec:
  [`docs/plan/m4.3-touch-follow-through.md`](plan/m4.3-touch-follow-through.md). The patch after
  the phone release finishes the interactions it opened, measured again on a seeded instance at
  390 × 844: the emoji picker becomes a keyboard-aware bottom sheet in front of the form, remembers
  the last eight glyphs, opens at the current icon and accepts multi-part emoji; toasts clear the
  keyboard and the phone bar; the phone type page keeps five controls in one row with a View menu
  and one labelled **View changed** band, and Cancel clears the search; capture opens the page's
  type and keeps values across a type switch; a loading type header reads `— records`; and no
  functional text sits below 11 px. No route, format, server field or dependency changes. The
  physical-iPhone pass is still open; Android has emulation only (§1, §8).

  **v0.4.4 — usability sweep.** **Implemented** (workspace `0.4.4`, not yet deployed;
  checkpoints 1–9 committed, schema 4); spec:
  [`docs/plan/m4.4-usability-sweep.md`](plan/m4.4-usability-sweep.md). A web-only pass over the
  surfaces used every day: completion and record-page trash gain the Undo the table already had;
  Schedule rows become whole-row targets and stop printing `Plant · plant`, with thumb-wide labelled
  horizon controls; the phone's saved-view strip wraps so no view hides under New view, and the
  strip reorders views for the whole space; board and gallery cards use property names and the
  gallery cover is a tinted band; the phone column panel loses truncating keys and desktop-only
  advice; empty types offer CSV import; the calendar opens on the current week and Today scrolls to
  today's row; relation fields collapse to the current value and fetch targets on demand; and a
  fresh home leads with Types instead of an empty Recent. No route, format, server field or
  dependency change. The v0.4.3 physical-iPhone gate is still open and precedes any keyboard
  claim; v0.4.4's device pass had emulation only.

  **v0.4.5 — schedule views.** **Implemented** (workspace `0.4.5`, not yet deployed; checkpoints
  1–6 committed, schema 4); spec:
  [`docs/plan/m4.5-schedule-views.md`](plan/m4.5-schedule-views.md). The Schedule page grows beyond
  its three buckets: a List view (the current agenda) and a Calendar view over every scheduled
  type, with the 7d/14d/30d horizon and the calendar month remembered per user and space, a type
  filter, and URL-backed view state so a view is shareable and survives refresh and back. A record
  can be snoozed for 1–90 days from a List row or a calendar day: the due date moves by the count
  from the same base a completion uses, the Calendar follows it, and the toast carries the Undo.
  The API shape stays on the existing agenda read — `rows` and `later_count` replace the three
  bucket arrays, `types` narrows, and `from`/`to` asks for a calendar window — and the List buckets
  become a client projection of the server's `status`. A snooze is the one new write route and
  records an update revision, not a completion. No body-format or schema change; completed records
  stay out of both views; no saved space-level views, boards by type or custom filter/sort builders
  until space-level views exist. The v0.4.5 device pass had emulation only, and the v0.4.3
  physical-iPhone gate still precedes any keyboard claim.

- **M5 — Search, linking and the writing surface.** **Landed** (workspace `0.5.2`, not yet
  deployed; checkpoints 1–8 implemented plus the v0.5.1 trust patch and the v0.5.2 visual
  refresh, schema 4); spec:
  [`docs/plan/m5-search-links-writing.md`](plan/m5-search-links-writing.md). Full-text search over
  titles and bodies within a space, reachable from the command palette, over an **in-memory inverted
  index derived from the markdown files**, rebuilt at boot and updated per changed object; in-body
  `[[Type/Title]]` wiki links whose edges are derived rather than written into frontmatter; a links
  panel on every object with relation backlinks and body mentions; and a deterministic local graph
  that also switches to the whole space. The record body gains a real markdown writing surface —
  toolbar, keyboard shortcuts, a `/` command menu, list continuation, live preview and `[[`
  autocomplete — because it is where links are typed; markdown remains the canonical source, with no
  WYSIWYG HTML. Relation properties already existed in M1, so this was UI plus a derived index and
  one read route. No dependency is added and no object file gains a key. The v0.5.1 patch adds
  bidirectional link rows, search landing, the remaining editor actions, previewed rename repair
  and a component-test layer without changing the format or adding a route.

- **M6 — Files and images.** **Landed** (workspace `0.6.0`, not yet deployed; schema 5); spec:
  [`docs/plan/m6-files-and-images.md`](plan/m6-files-and-images.md). Attachments stored beside the
  object under `files/`, referenced from frontmatter; thumbnails; a `file`/`image` property format;
  cover images. Bytes stay on disk and in the backup chain.

- **M6.1 — Attachments UX.** **Implemented** (workspace `0.7.0`, not yet deployed; checkpoints 1–7,
  schema 6); spec: [`docs/plan/m6.1-attachments-ux.md`](plan/m6.1-attachments-ux.md). One record
  holds a set of files and photos in a new `attachments` format whose value is an ordered list of
  the same `files/<sha256>/<name>` paths, capped at 200 and edited as one grid of image tiles and
  file rows with upload, paste, drop, remove and `Set as cover`; the record's cell stages the whole
  list and commits it once. A `/s/<space>/library` page lists every stored path with the live or
  trashed records that use it, filtered by kind, type and name and sorted by recent, name or size,
  and space settings show the attachments' weight and collect the bytes no record names. Images
  pasted into a body upload and insert `![](files/…)`; a body image counts as a reference, so GC
  never deletes bytes a body renders and the health read reports one whose bytes are missing. The
  lightbox becomes a wrapping carousel with a counter and arrow keys. `FORMAT_VERSION` is `6` and a
  schema-5 space upgrades on its first write; no dependency is added.
- **M6.2 — Workspace UX.** **Implemented** (workspace `0.7.1`, not yet deployed; checkpoints 1–9,
  schema 6); spec: [`docs/plan/m6.2-workspace-ux.md`](plan/m6.2-workspace-ux.md). A v0.7.1 patch
  with no schema change: one searchable property picker serves filter, sort, columns, add, manage and the command
  palette; Filter/Sort/Columns become anchored popovers on a fine pointer and one View sheet on a
  phone, with active conditions as chips, schedule quick filters and type-aware value editors;
  records gain add/manage property and a property search; the schema page becomes Types/Properties
  tabs with search and a phone master-detail flow; and a text/select/multi-select column can be
  promoted to a relation to a newly created type, previewed, staged and linked with the original
  values kept in history and the original key restored. `FORMAT_VERSION` stays `6`. Nine
  checkpoints, landed.
- **M8 — Computed properties.** **Implemented** (workspace `0.8.0`, not yet deployed; eight
  checkpoints, schema 7); spec:
  [`docs/plan/m8-computed-properties.md`](plan/m8-computed-properties.md). A property gains an
  optional `compute` block: a `formula` over its own stored properties, or a `rollup` aggregating a
  relation's target property (`count`, `sum`, `min`, `max`, `list`). The result type stays the
  property's `format`, with one new computed-only `list` format for label lists. The formula language
  is a hand-written lexer, Pratt parser, static type checker and non-panicking evaluator, with
  definition errors as `422`s and per-request evaluation against one `today` in the space's zone;
  the evaluator materializes only the keys a list read needs. Read-only values are never stored in
  frontmatter, history or the search index; a stored value on a computed key is refused. Both kinds
  are authored from the schema page and the table's add-property sheet with an insertable field and
  function reference; cells and record fields render read-only with the kind, result and definition;
  filter, sort and CSV read calculated columns, and CSV import refuses a non-empty calculated cell.
  Renaming a key rewrites every reference, and deleting a referenced property or a rollup's target
  type is a `409` that names the holder. The seed space's Plant type carries `days_since_watered`
  (formula), `related_plants` (count) and `related_titles` (list).
  - **M8.1 — Grid interaction.** `0.8.1`, no format change; spec:
    [`docs/plan/m8.1-grid-interaction.md`](plan/m8.1-grid-interaction.md) (implemented 2026-11-11,
    checkpoints 1–5; schema 7, no format, route or dependency change). Tab and Shift+Tab movement,
    rectangular cell selection, copy a range as TSV or a markdown table, and an ephemeral
    aggregation footer over the displayed rows. Read-only; every later grid write builds on this
    selection.
  - **M8.2 — Trust and bulk writing.** `0.8.2`, no format change. Restore a revision, undo the last
    write, compare any two revisions, a space activity feed, a trash purge preview, a conflict
    inbox for an external edit that races a write, and the space doctor (unparsed files, dangling
    relations, duplicate keys, invalid formula references, orphan bytes, index drift). TSV paste
    reuses the CSV cell rules, and clear-range and bulk transforms ship only with undo. This
    absorbs the former history-depth milestone.
  - **M8.3 — Retrieval and capture.** `0.8.3`, no format change. Unlinked mentions with one-click
    linking, a shared-context panel, relation previews, search filter chips and history,
    cross-space results, a bookmarklet clipper and a PWA share target into Quick capture.
  - **M8.4 — Portability and scripting.** `0.8.4`, no format change. A space export archive and
    validated import, scheduled snapshots with restore, a `thing` CLI over the core, an `inbox/`
    drop import with quarantined failures, static read-only publish, and JSON export for tooling.
  - **M8.5 — Time and habit.** `0.8.5`, no format change. An ICS feed per scheduled type, completion
    stats and streaks derived from revisions, a since-last-visit summary, and a daily-note route
    with a browser-local daily type.
- **M9 — Property depth and presentation.** **Landed** at `0.9.1`, schema 8: presentation as
  `0.9.0` and the property depth as `0.9.1`, with the `0.9.1` patch
  [`m9.2-one-property-sheet.md`](plan/m9.2-one-property-sheet.md) folded in before the release.
  Specs:
  [`docs/plan/m9-property-depth-and-presentation.md`](plan/m9-property-depth-and-presentation.md)
  (written 2026-11-11; checkpoints 1–6 landed 2026-11-13) and the depth half's execution spec —
  the work, tests, acceptance and gates for checkpoints 7–13 —
  [`docs/plan/m9.1-property-depth.md`](plan/m9.1-property-depth.md) (written 2026-11-15;
  checkpoints 7–13 landed 2026-11-22). Two halves on one schema bump. **Presentation
  (checkpoints 1–6):** a property gains an optional `display`
  block — `align` for every format, and `currency` (ISO 4217), `decimals` (0–4) and `grouping` for
  numbers — and a table view gains `footer` and `footer_hidden`, so the M8.1 summary band can be
  switched off for a view or blanked per column and its amounts read in the property's currency. The
  web owns one number grammar (`lib/presentation.ts`); a stored value, a sort, a filter and a CSV
  cell stay raw, and the server's `label` stays plain. `align: auto` right-aligns numbers, a visible
  change named in the release notes. **Depth (checkpoints 7–12, landed 2026-11-22):** validation
  (`min`/`max`/`pattern`/`unique`, with `required` staying on the membership), create-time defaults,
  rollup filters, a member/assignee format, relation target filters and a one-to-one constraint, the
  `coalesce`/`contains`/`replace`/`date_add`/`format_date` formula additions, and the shared daily
  type, with the property sheet of `m9.2` carrying the definition and the membership together. It
  fixed property semantics before views and agents are built on them.
- **M9.3 — Night Glass themes.** **Landed** (workspace `0.9.2`, space schema 8 unchanged, web,
  accounts and docs; one account preference pair and `PATCH /api/auth/me`; no space route,
  permission or dependency change; checkpoints 1–5 implemented); spec:
  [`docs/plan/m9.3-night-glass-themes.md`](plan/m9.3-night-glass-themes.md). The neutral ladder —
  ground, lift, inset, matte surfaces, lines, text, glass fills, chrome text, the no-blur fallback —
  is one green literal set today, so a space's accent only tints selection. The patch re-expresses
  every one of those tokens as `oklch(L C var(--theme-hue))` with today's lightness kept, sets a
  curated hue per accent and scheme (Lichen pinned to the shipped `150°`/`95°`), raises the dark
  glass chroma so the frosted chrome carries the space's hue, and leaves the photo lupe, the pane
  wash over pictures, the shadows and the semantic pair neutral in every theme. Contrast is
  measured across all twelve theme/scheme ladders before the ladder ships: the lowest pair anywhere
  is `4.62`, against today's `4.64` floor. Space settings' Appearance swatches become room previews;
  the accent stays the only control and `space.yml` gains nothing.
- **M9.4 — Daily notes.** **Landed** (workspace `0.9.3`, space schema 8 unchanged, web only: no
  `space.yml` key, no server route, no dependency; checkpoints 1–5 implemented); spec:
  [`docs/plan/m9.4-daily-notes.md`](plan/m9.4-daily-notes.md). The daily page stops being "today
  and nothing else". `/s/<space>/daily` stays Today as a `replace` redirect to the day,
  `/s/<space>/daily/<YYYY-MM-DD>` opens any day — its record, or a day card that offers to write
  it — and `/calendar` lays the space's month or week out over the existing `MonthGrid`, marking
  written days, the notes in each day panel and the scheduled rows still outstanding that day. A
  daily record carries a day strip: `‹` / `›` to the adjacent days, Today, and the month, with
  `[` / `]` / `t` while one is open. Only today is created by arrival; navigation never writes.
  The month is one ordinary list read over a `title` range and the day's chores one agenda range
  read, so the calendar adds no query language; a run of written days is bounded to 90 and says
  `90+`. Body templates wait for M10.2 and the type's create-time defaults carry the structured
  half.
- **M9.5 — Types at hand and the UX sweep.** **Landed** (workspace `0.9.4`, space schema 8
  unchanged, web only: no `space.yml` key, no server route, no dependency; checkpoints 1–5 and 2.5
  implemented);
  spec:
  [`docs/plan/m9.5-types-and-ux.md`](plan/m9.5-types-and-ux.md). The type and property library gets
  one plain-language name, **Types & properties**, and one front door: a page-header action, the
  home and quick-capture links, the rail and phone-sheet Types headers, the command palette and
  space settings all land on the matching create form through `?new=type` / `?new=property`, with
  the name focused. A rail type row keeps opening its table and gains a pencil to its editor. The
  patch also closes the audit's interaction defects — the tab-key pattern, the props/Manage/Add
  vocabulary split, the duplicate Members id, the palette's no-hit grammar, the blank properties
  landing — and brings the Calendar and Schedule's glass header to the Overview, a journal day,
  Types & properties, Library, Members, Trash, Space settings, Account settings, All spaces and
  Changelog; the type page keeps its identity card and a record its sheet. It replaces the generic
  note favicon with the product's 2 × 2 ledger mark, a theme-aware SVG plus apple-touch and manifest
  icons. The Night Glass materials, the record sheet, the table model and the day grammar do not
  change.
- **M10 — View model depth.** **Landed** at `0.10.0`, schema 9, thirteen checkpoints; spec:
  [`docs/plan/m10-view-model-depth.md`](plan/m10-view-model-depth.md) (written 2026-12-01).
  List, pivot, tree-over-a-self-relation and timeline views; grouping in table and list;
  conditional formatting as saved view rules; row height and pinned columns; record layout;
  relation preview configuration; and saved cross-type queries. The 6.5 and 6.6 patches added
  2026-12-02 make the new kinds' settings editable after creation and give property management
  its UX pass. Persisted aggregations moved to
  M9 with the table's summary band; the rest of view depth stays here.
  - **M10.1 — Charts and overview.** `0.10.1`, schema 9. Chart view kinds (bar, line, pie), metric
    blocks, and a space overview composed of pinned views — not a freeform block canvas.
  - **M10.2 — Templates.** `0.10.2`, no format change. Record templates under `templates/<type>/`,
    and type and space templates built from the export archive. They land after schema, defaults,
    layouts and archive import, so a template carries a settled model.
- **M11 — Agent surface.** **Planned.** Long-lived API tokens (a bearer alternative to the session
  cookie), a generated OpenAPI document, an MCP server exposing list/create/update/search over
  spaces, and signed outbound webhooks. This is what lets the user's omp agents drive their own app
  the way they drive the self-hosted Anytype today, and the webhook surface gives external
  automation without an in-server workflow engine.
- **M12 — Collaboration depth.** **Planned.** Presence over the existing WebSocket, a per-user
  watch/inbox, comments and mentions, an assignment UI over the member format, and a per-record
  activity timeline. Comments prefer ordinary objects of a reserved type so the space gains no
  second content store.
- **M13 — Forms and public sharing.** **Planned.** A schema-driven form per type with chosen
  fields, required flags, help text and uploads; public or authenticated submission behind a scoped
  token with rate and size limits; and read-only share links for a record or saved view. This is
  the first unauthenticated write surface, so it gets its own security pass.
- **M14 — Desktop.** **Planned.** Tauri shell around the built SPA with a local space directory
  that works offline. Sync is per object: `GET /api/spaces/{space}/objects?since=<rev>` returns
  changed markdown files verbatim, `PUT` sends the file back with `If-Match: <rev>`; a conflicting
  write is not merged but both versions are kept (the loser lands in history and in `conflicts/`),
  because the format cannot lose data it was given. Desktop runs last because it is the only
  milestone that duplicates the storage, sync and conflict story, and it should carry a format and
  property model that have stopped moving.



## Delivery protocol

**Delivery protocol — applies to every step below.** Each numbered step is exactly one checkpoint and
one work unit. Do NOT run two steps in a single turn, and do NOT continue past a checkpoint on your
own initiative.

For each step, in order:

1. Do the step's work on a clean tree.
2. Run the step's own verification commands. For Rust the gate is
   `cargo build --workspace && cargo test --workspace && cargo fmt --all --check &&
   cargo clippy --workspace --all-targets -- -D warnings`; for web work `npm run lint && npm run
   typecheck`. `rustfmt` (1.9.0) and `clippy` (0.1.98) come from home-manager alongside `rustc`
   (`/etc/nixos-config/home/devbox.nix`) and are on `PATH`, so all four commands run as written
   (verified 2026-10-18). If a machine lacks them, `AGENTS.md` has the
   `nix shell nixpkgs#rustfmt nixpkgs#clippy -c ...` fallback. Never claim a formatting or lint pass
   that did not run.
3. Stop and report, in this order and no longer than it needs to be:
   - **Built** — the files created or changed, and the observable behavior that now exists.
   - **Concepts** — the Rust or React ideas this step introduced, briefly: what the construct is,
     what problem it solves here, and where to read further in the code. This project is being used
     to learn the stack, so a step whose code the user cannot follow is not finished.
   - **Decisions taken** — anything the step had to settle that the plan did not already fix, and why.
     Anything the plan did fix is not repeated.
   - **Verified** — the exact commands run and their observed output, including the failure cases that
     were exercised. Never claim a check that was not run.
   - **Test it** — a numbered manual walkthrough of the checkpoint's new behavior for the user:
     route/URL, viewport or device, the action, and the expected result; plus the one check this
     machine cannot run, if any. Automated gates stay under **Verified**.
   - **Inspect** — the one or two files worth reading by hand, and the fastest way to see the behavior
     in a browser, a `curl`, or a file on disk.
   - **Proposed commit** — a single imperative one-line message covering the step.
4. Wait. Do not commit — the user commits manually. No `git add`, `git commit`, `git tag`, `git push`
   or history rewrite of any kind; only the user stages and commits. Do not begin the next step until
   told to.

A step whose verification fails is fixed inside that step; do not carry a failure forward and do not
start the next step to "come back to it". If a step turns out to hide work for more than one sitting,
stop at a point where the tree builds and the tests pass, say so, and split the remainder into the
next checkpoint rather than leaving the tree broken.

If the plan is silent on something that matters, or looks wrong now that the code is in front of you,
**ask the user and stop** rather than picking silently. The "Decisions taken" line is for small
mechanical settlements (a helper's name, which of two equivalent call shapes) — not for quietly
narrowing scope, changing the file format, or skipping a verification.

## Deployment

**Deployed 2026-10-21** as `v0.1.0`. The deployment is a self-hosted container with a persistent
data volume; Postgres is **not** involved, so a nightly `tar` of that volume is a complete logical
backup. Host-specific provisioning, addresses and tunnel configuration are kept outside this
public repository.

- Register the first account before the instance is publicly reachable: the first account becomes
  the owner without an invite, so the instance must not be exposed unclaimed.
- Production pulls the pinned image built by the `v*` CI job rather than compiling Rust on the
  host; a Rust release build needs more memory and cores than a small deployment host typically
  has.
- Set `THING_COOKIE_SECURE=true` and `THING_PUBLIC_URL` to the deployment's own origin. The
  compose port binds loopback by default; widen `THING_BIND`/`THING_LISTEN_IP` only behind the
  tunnel.
- The data volume is the only state. Keep it on durable storage owned by the image's unprivileged
  user, and include it in the host's backup routine.
