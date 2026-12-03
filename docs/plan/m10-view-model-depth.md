# M10 — View model depth, v0.10.0

Target: workspace `0.10.0`, on-disk `schema: 9`. Thirteen checkpoints, one per turn under the
AGENTS delivery protocol. Written 2026-12-01; the 6.5 and 6.6 patches were added 2026-12-02 after
the first six landed.

**Status: in progress at schema 9; checkpoints 1–6.5 landed.** The roadmap's M10 entry
([`docs/ROADMAP.md`](../ROADMAP.md)) names the scope; this file is the execution spec for it.
Checkpoints 1–13 are implemented later, one per turn, each ending uncommitted.

## Working agreement — AGENTS.md is binding

Read `AGENTS.md` in full before the first action and again before every checkpoint. This section
restates only the rules a format-moving milestone is most likely to break; `AGENTS.md` wins over
this file where they differ, and a conflict stops the turn for a question rather than a quiet
choice.

- **One checkpoint per turn.** Do the checkpoint, run its gate, report, stop. Never start the next
  checkpoint on your own initiative, even when the tree is green.
- **The user commits; the agent never does.** No `git add`, `commit`, `tag`, `push`, `stash`,
  `reset`, `checkout -- .` or history rewrite. Leave the tree uncommitted. Read-only git is fine.
- **Never touch the dev account or the data.** `a@b.c` / `devpass123` stays fixed; never reseed,
  rotate a password, write sessions into `data/accounts.sqlite`, or delete `./data`. Fixtures live
  in `tempfile::TempDir` or `scripts/seed.sh`, never in the repo's `data/`.
- **Both gates, every checkpoint.** Rust: `cargo build --workspace && cargo test --workspace &&
  cargo fmt --all --check && cargo clippy --workspace --all-targets -- -D warnings`. Web, from
  `web/`: `npm run test:run && npm run lint && npm run typecheck && npm run build`. Never claim a
  gate that did not run.
- **Schema moves 8 → 9 once, in checkpoint 1.** `FORMAT_VERSION` is raised there and never moves
  again this milestone. `MIN_FORMAT_VERSION` stays `1`.
- **Changelog in the same tree.** Every user-visible checkpoint extends the open `Unreleased` entry
  in `web/src/content/changelog.ts`; checkpoint 11 turns it into `0.10.0`.
- **Report shape.** End every checkpoint with **Built**, **Concepts**, **Decisions taken**,
  **Verified**, **Test it**, **Inspect**, **Proposed commit**, exactly as `AGENTS.md` and the
  roadmap's delivery protocol describe. **Test it** is a numbered manual walkthrough, never the
  automated gate.
- **The plan is not a licence to re-plan.** If the code contradicts a detail here (a symbol moved,
  an existing helper already does the job), settle the small mechanical case in **Decisions taken**
  and continue. If the contradiction changes scope, the format, an API or a locked decision, stop
  and ask.
- **Delete nothing you did not add.** The four existing view kinds, the table's summary band, the
  phone table, the bulk bar, the saved-view strip and every existing refusal are in scope to
  preserve.

## Context

The view model has four kinds and no way to read a type beyond a flat, paged list. Grounded in the
current code:

- **Four view kinds exist** — `ViewKind` at `crates/core/src/model.rs:337`: `table`, `board`,
  `gallery`, `calendar`. `ViewDef` (`model.rs:399`) is one flat struct whose kind-specific legality
  is enforced only by `validate_views` (`crates/core/src/validate.rs:451`) and its per-kind
  `validate_view` (`validate.rs:511`). Views are capped `1..=MAX_VIEWS` (50, `model.rs:314`), keys
  mint once, the kind is immutable, and the default view is slot 0.
- **The read is filter plus total sort.** `query::apply` (`crates/core/src/query.rs:17`) applies a
  view's filter and sort order and nothing else. Grouping and aggregation are client-side today:
  board lanes come from `groupRows` (`web/src/lib/views.ts:246`), the summary band from
  `web/src/lib/aggregate.ts`. The list route returns one flat paged read
  (`crates/server/src/routes/objects.rs:99`), and `value_columns`
  (`crates/server/src/routes/values.rs:122`) adds each kind's special keys to every row's `values`.
- **The record page renders fields in membership order.** `effectiveMembers`
  (`web/src/lib/schema.ts:212`) feeds `object-panel.tsx:408`; there is no per-type layout and no way
  to hide a field from the record sheet.
- **A relation renders as title-only chips.** `relationChips`
  (`web/src/lib/format.ts:52`) splits the `", "`-joined label; there is no per-target value and no
  preview configuration.
- **A space has no saved read beyond a type's views.** `SpaceFileKind`
  (`crates/core/src/store/mod.rs:56`) and `classify` (`store/mod.rs:75`) name the fixed
  directories; `FsSpaceStore::create` (`crates/core/src/store/fs.rs:72`) makes them and
  `list_files` (`store/fs.rs:221`) enumerates them. No cross-type query exists.
- **Dependent-view guards cover only `group_by` and `date_property`.** `dependent_views`
  (`validate.rs:501`) names those two fields; the property-removal route refuses such a removal and
  the forced path rewrites the type (`crates/server/src/routes/properties.rs:336-404`).
- **The theme has three tone tokens.** `--color-accent`, `--color-warning` and `--color-danger`
  (`web/src/styles/globals.css:44-49`); there is no success token and no row-density token.

The consequence in use: the type page offers one table and three card surfaces; a list with section
headers needs a second type; a pivot needs an export; a hierarchy needs a second property; the
record sheet's field set is fixed by membership; a relation reads as bare titles; and a question
across types cannot be saved.

## Locked decisions

1. **Schema 9, additive.** `FORMAT_VERSION` (`crates/core/src/lib.rs:30`) moves `8 → 9`;
   `MIN_FORMAT_VERSION` (`lib.rs:27`) stays `1`. Every new key is optional except the per-kind
   required keys named below. A `0.9.x` binary refuses a file carrying a new key
   (`deny_unknown_fields`) — the same accepted stance as M9.1's decision 1, named in one
   release-notes sentence. Read-modify-write upgrades older files in place.
2. **Four new kinds: `list`, `pivot`, `tree`, `timeline`** (serde snake_case, `ViewKind`
   `model.rs:337`). Kind is chosen once and immutable; every rule that holds for the four existing
   kinds (key minting, name uniqueness, default-first, `1..=50`) holds unchanged.
3. **Grouping is one grammar.** `group_by` names a `select` member; it is required on `board`,
   optional on `table`, `list` and `timeline` (lanes), and refused on `gallery`, `calendar`,
   `pivot`, `tree`. Lanes follow saved option order then a trailing "No value" — the existing
   `groupRows` rule. Table and list grouping applies to the rows the list read returned, exactly
   like the summary band's scope.
4. **Pivot grammar.** `row_property` (required `select`), `column_property` (optional `select`;
   absent means one "All records" column), `metric: {kind: SummaryKind, property}` (optional;
   absent means `{kind: rows, property: title}`). `metric.kind` must satisfy the existing
   `SummaryKind::fits` (`model.rs:361`) for the resolved format, and `title` accepts only `rows` —
   the footer's exact rule. A pivot carries no `columns`, `widths` or footer fields. Row and column
   order follow option order with a trailing "No value". A totals row always renders; a totals
   column renders only when `column_property` splits the grid, because the one-column
   "All records" grid would print the same margin twice. A cell is read-only; click-through is
   deliberately not in `0.10.0`.
5. **Tree grammar.** `parent_property` (required) names a single — not `multi` — `relation` member
   whose `target_type` is this type. Roots are rows with no parent value, or whose parent is outside
   the filtered row set; a cycle renders its members at root level. Cycles are render-time only —
   they are values, not schema — and never enter `problems()`.
6. **Timeline grammar.** `date_property` (required, a `date` member — the calendar's existing rule
   and error sentences), `end_date_property` (optional, `date`), `group_by` optional lanes. Bars
   are day-granularity in the space's timezone; an absent or earlier `end_date_property` renders a
   single-day bar. No `columns`; it is not a `MonthGrid` reuse.
7. **Conditional formatting is saved view rules.** `rules: [{when: Filter, tone}]` where `tone` is
   `accent | warning | danger` — the three tokens that exist; no new colour is added. Cap
   `MAX_RULES = 10`. First matching rule wins. Legal on `table`, `board`, `gallery`, `list`,
   `tree`; refused on `calendar`, `pivot`, `timeline`. Each `when` validates exactly like a view
   filter, rebased under `views.<key>.rules.<i>.when`.
8. **Table craft.** `row_height: compact | regular | relaxed` on `table` and `list` only; absent
   means today's density (`compact` = `py-0.5`, `regular` = `py-1.5`, `relaxed` = `py-2.5`, with
   the coarse-pointer 44 px floor always winning). `pinned: 0..=MAX_PINNED (3)` on `table` only,
   freezing the first N data columns beside the already-sticky title.
9. **Record layout is the record page's exact visible set.** `TypeDef.layout: Option<RecordLayout>`
   with `RecordLayout { fields: Vec<String> }`; `fields` is the ordered set of property keys
   (declared members or generated schedule keys) the record page shows — unlisted members are hidden
   **from the record page only**, remaining in views, CSV, search and the palette. Absent layout is
   today's membership order. The record page's Manage sheet owns it (reorder, show/hide, "Reset to
   type order" clears it); the record page's Add property appends to it when it exists, so a new
   field never strands. The schema page keeps editing membership only. *(The user delegated this
   choice; the alternative — order-only — would duplicate what Manage already does to
   `type.properties`.)*
10. **Relation preview is a property-level key rendered through a new response field.**
    `PropertyDef.preview: Option<String>` (relation formats only) names a stored, non-computed,
    non-relation property of `target_type`. When set, the relation's `ValueJson` gains
    `targets: [{id, text}]` built server-side in `routes/values.rs`, one entry per named target with
    `text` = the preview value rendered in the value grammar (option name, formatted number, date).
    `label` is unchanged; CSV is unchanged; chips prefer `targets` and keep the `relationChips`
    label-split as fallback. Chips read "Title · text".
11. **Saved cross-type queries are files.** One `queries/<key>.yml` per query:
    `QueryDef { key, name, types, filter, sorts }`, `schema: 9`. `types` is required,
    `1..=MAX_QUERY_TYPES (20)`; `filter` conditions must validate against every named type;
    `sorts` accept only `title` and `updated_at` (no mixed-format ordering across types). Caps:
    `MAX_QUERIES = 50`, `MAX_QUERY_NAME_LEN = 80`; keys mint once via `key_from_name`. Routes
    (reads member, writes editor): `GET/POST /api/spaces/{space}/queries`,
    `PATCH/DELETE /api/spaces/{space}/queries/{key}`,
    `GET /api/spaces/{space}/queries/{key}/results` — a paged `{query, total, offset, limit,
    has_more, objects}` read whose rows are existing `SummaryJson` rows (each already carries
    `type`) with empty `values`; results merge per-type `query::apply` outputs into one global
    order. Events: `query.saved {key}` / `query.deleted {key}`. A property deletion strips a query's
    conditions naming it and keeps the query (the queries page shows a "no conditions" state); a
    property key rename rewrites them. *(The user delegated this surface; it is a rail entry and a
    page, not a second view kind.)*
12. **Grouping, pivot, tree and timeline compute client-side over the same flat rows read**;
    `value_columns` grows per kind (`row_property`, `column_property`, `metric.property` when not
    `title`, `parent_property`, `end_date_property`, plus the existing `group_by` rule) so every
    renderer consumes one `useObjects` read. `query.rs` gains no grouping engine — persisted
    aggregation already moved to M9's summary band.

## The format (schema 9, additive)

### A type's views and layout

`types/<key>.yml` keeps its existing shape and gains optional view fields, plus the type-level
`layout` block:

```yaml
schema: 9
key: plant
name: Plant
name_plural: Plants
properties:
  - key: room
  - key: status
  - key: watered
  - key: height
  - key: parent
  - key: planted_on
  - key: harvested_on
views:
  - key: all
    name: All
    kind: table
    filter: { op: and, conditions: [] }
    sorts: []
    columns: [title, room, watered, height]
    group_by: room
    rules:
      - when:
          op: and
          conditions:
            - property: watered
              condition: less
              value: 2026-11-01
        tone: danger
    row_height: relaxed
    pinned: 2
  - key: this_week
    name: This week
    kind: list
    filter: { op: and, conditions: [] }
    sorts: []
    columns: [title, watered, height]
    group_by: room
    row_height: regular
  - key: rooms
    name: Rooms
    kind: pivot
    filter: { op: and, conditions: [] }
    sorts: []
    columns: []
    row_property: room
    column_property: status
    metric: { kind: sum, property: height }
  - key: family
    name: Family
    kind: tree
    filter: { op: and, conditions: [] }
    sorts: []
    columns: [title, watered]
    parent_property: parent
  - key: season
    name: Season
    kind: timeline
    filter: { op: and, conditions: [] }
    sorts: []
    columns: []
    group_by: room
    date_property: planted_on
    end_date_property: harvested_on
layout:
  fields: [room, watered, height, parent]
default_view: all
```

| Field | Kinds | Values | Absent means |
|---|---|---|---|
| `group_by` | `board` (required), `table`, `list`, `timeline` (optional) | a `select` member key | no lanes or sections; a board is refused |
| `rules` | `table`, `board`, `gallery`, `list`, `tree` | at most 10 `{when: Filter, tone}`; `tone` is `accent`, `warning` or `danger` | no tint |
| `row_height` | `table`, `list` | `compact`, `regular`, `relaxed` | `regular` (today's `py-1.5`) |
| `pinned` | `table` | `0..=3` | `0` (the title stays sticky as today) |
| `row_property` | `pivot` | a `select` member key | required |
| `column_property` | `pivot` | a `select` member key | one "All records" column |
| `metric` | `pivot` | `{kind: SummaryKind, property: key}` | `{kind: rows, property: title}` |
| `parent_property` | `tree` | a single `relation` member targeting this type | required |
| `end_date_property` | `timeline` | a `date` member key | a single-day bar |

`layout` is a type-level block, not a view: `fields` is an ordered list of declared member keys or
generated schedule keys, with no duplicates. The record's title is its header, not a field, so
`title` is not a layout entry. Absent means membership order; `layout: null` clears it.

### A relation's `preview`

`properties/<key>.yml` gains one optional relation field:

```yaml
schema: 9
key: parent
name: Parent
format: relation
target_type: plant
preview: watered
```

- `preview` is `relation` only and requires a `target_type`.
- It names a property of the target type that is stored (not computed) and is not itself a
  relation.
- Absent means a chip carries the title only. A preview that no longer resolves is kept and
  reported by the space health read; it never blocks the space or a relation write.

### A saved query

`queries/<key>.yml` is a new file kind:

```yaml
schema: 9
key: water_this_week
name: Water this week
types: [plant, task]
filter:
  op: and
  conditions:
    - property: room
      condition: equal
      value: study
sorts:
  - property: title
    direction: asc
```

| Field | Values | Absent means |
|---|---|---|
| `key` | a lowercase key, minted once from `name` | required |
| `name` | 1–80 characters | required |
| `types` | 1–20 distinct, existing type keys | required |
| `filter` | an ordinary `Filter`, validated against every named type; an empty filter passes every record | required |
| `sorts` | `title` and/or `updated_at`, each with a direction; an empty list uses the total order (`updated_at` newest first, then id) | required |

### Store grammar

- `QUERIES_DIR = "queries"` beside the other layout consts (`store/mod.rs:23-37`).
- `SpaceFileKind::Query` (`store/mod.rs:56`) and a `classify` arm for
  `(None, QUERIES_DIR)` with a `.yml` extension (`store/mod.rs:75`).
- `query_path(key)` beside `type_path` and `property_path`.
- `FsSpaceStore::create` (`store/fs.rs:72`) creates the directory and `list_files`
  (`store/fs.rs:221`) collects it.
- `markdown.rs` gains `parse_query` / `serialize_query`, mirroring `parse_property` /
  `serialize_property`; the `check_schema` path refuses a query below or above schema 9 like any
  other document.

### Upgrade path

- A schema-8 type, property or space file parses unchanged: every new key is optional and absent.
- The first write emits `schema: 9` and the keys only when set.
- `crates/core/tests/fixtures/` moves to `schema: 9` and gains: one type fixture exercising every
  new kind and view field, one property fixture carrying `preview`, and one `fixtures/queries/`
  file. `invalid/` gains a calendar carrying `rules`, a pivot without `row_property`, a tree whose
  parent is `multi`, a layout naming a ghost key, and a query sorting by a property key.

## The rules

### View validation

All sentences are lowercase, name the field through `views.<key>.<field>`, and join the existing
`validate_view` match. The shared checks (`columns` membership and duplicates, `widths`, footer
fields, filter, sorts) stay where they are.

- **`list`.** `columns` must start with `title` and resolve to members; `group_by` is optional and
  must name a `select`; `row_height` and `rules` are legal. `widths`, `footer`, `footer_hidden`,
  `footer_summary`, `cover` and `date_property` are refused: `belongs to table views only` for the
  widths and footer fields, `belongs to gallery views only` for `cover`, and
  `belongs to calendar views only` for `date_property`.
- **`pivot`.** `columns` must be empty (`must be empty for a pivot`, the calendar's sentence
  shape). `row_property` is required and must name a `select`; a missing or non-select value reads
  `a pivot needs a select property to pivot on`, and an unknown key `names no member: {key}`.
  `column_property` is optional and must name a `select`. `metric`, when set, must fit its
  resolved format through `SummaryKind::fits` (`does not fit this property's format`); `title`
  accepts only `rows` (`title accepts only the rows measure`). Everything else is refused per the
  field table below.
- **`tree`.** `columns` must start with `title` and resolve to members.
  `parent_property` is required, a single relation, and its `target_type` must equal the type key:
  `parent_property must name a single relation to {type}`; `names no member: {key}` when missing.
  `rules` is legal; everything else is refused per the field table below.
- **`timeline`.** `date_property` is required and `date` (the calendar's sentences verbatim:
  `must name a date property`, `must name a date property, not a datetime`,
  `is required for a calendar` becomes `is required for a timeline`).
  `end_date_property` is optional and `date`; `group_by` is optional and `select`. `columns`
  must be empty (`must be empty for a timeline`). Everything else is refused per the field table
  below.
- **`table` gains** optional `group_by` (`select`), `rules` (at most 10, each `when` a valid
  filter, `tone` enum-checked), `row_height`, and `pinned` (`0..=3`).
- **`board`** keeps its required `group_by`, and becomes legal to carry `rules`.
- **`gallery`** becomes legal to carry `rules`; its `cover` rule is unchanged.

Each new field refuses every kind it does not own with the same sentence, so the field table is
the one source of truth:

| Field | Legal kinds | Refusal |
|---|---|---|
| `group_by` | `board`, `table`, `list`, `timeline` | `belongs to board, table, list and timeline views only` |
| `rules` | `table`, `board`, `gallery`, `list`, `tree` | `belongs to table, board, gallery, list and tree views only` |
| `row_height` | `table`, `list` | `belongs to table and list views only` |
| `pinned` | `table` | `belongs to table views only` |
| `row_property`, `column_property`, `metric` | `pivot` | `belongs to pivot views only` |
| `parent_property` | `tree` | `belongs to tree views only` |
| `end_date_property` | `timeline` | `belongs to timeline views only` |

New validators, called from `validate_views` or the definition checks:

- `validate_layout(schema, def)` — every `layout.fields` entry is a declared member or a generated
  schedule key; no duplicates; path `layout.fields` (`names no member: {key}`,
  `lists {key} more than once`).
- `validate_preview(schema, property)` — `preview` is relation-only; requires `target_type`; names
  a stored, non-computed, non-relation property of the target type. Path `preview`:
  `belongs to relation properties only`, `preview needs a relation with a target type`,
  `names no property of the target type: {key}`, `must name a stored property`,
  `must not name a relation`.
- `validate_query(schema, query)` — `types` names 1–20 distinct, existing types; the filter
  validates against each; sorts are `title`/`updated_at` only (path `sorts`,
  `must sort by title or updated_at`); `name` is 1–80 characters and `key` is a valid slug.

### Problems

- `layout` and hand-edited view fields surface through `/health`'s existing `view_problems`, with
  an empty `view_key` for the type-level layout problem (the existing type-level convention).
- Hand-edited queries surface through a new `Problems.query_problems`; hand-edited previews through
  a new `Problems.preview_problems`. Both entries mirror `ComputedProblem`
  (`crates/core/src/compute.rs:29`): the property or query key, an empty `type_key` when the
  problem is not tied to one type, the field path, and the message. Neither list takes a space
  offline; a query naming a type the space no longer holds is reported, never deleted.

### Removal and rename blast radius

`dependent_views` guards exactly the required kind keys and refuses a removal with the existing
`409 "views use property"` shape, even under `force=true`:

| Reference | Removal | Rename |
|---|---|---|
| `board.group_by` | refuse: `groups by {key}…` | rewrite |
| `calendar.date_property`, `timeline.date_property` | refuse: `uses {key} as its date property…` | rewrite |
| `pivot.row_property` | refuse: `pivots on {key}, which is being removed; change the view first` | rewrite |
| `tree.parent_property` | refuse: `branches on {key}, which is being removed; change the view first` | rewrite |
| `table`/`list`/`timeline.group_by` | clear, cover-style | rewrite |
| `pivot.column_property` | clear | rewrite |
| `timeline.end_date_property` | clear | rewrite |
| `pivot.metric.property` | reset to the `rows`/`title` default | rewrite |
| `layout.fields` | strip the entry | rewrite |
| `rules[].when` | strip the condition; drop an emptied rule | rewrite |
| `preview` naming the removed property on a relation targeting that property's type | clear | rewrite when that property is renamed |
| `queries/*.yml` filter conditions | strip the condition; keep the query | rewrite |

The forced removal path keeps its existing shape: `remove_property_from_type` strips columns,
filters, sorts, widths, footer lists and every new optional reference; `prune_view_fields`
drops any field whose kind no longer owns it; `rename_property_key` rewrites every new reference
before the file is written.

### The read and the renderers

- `value_columns` chains `row_property`, `column_property`, `metric.property` when it is not
  `title`, `parent_property`, `end_date_property` and the existing `group_by`, so one `useObjects`
  read carries every column a new kind draws.
- `list-view.tsx`: title and inline column values, section headers from `groupRows`,
  `row_height`, and `data-tone` from the first matching rule.
- `tree-view.tsx`: indented rows with disclosure chevrons; roots are the no-parent and
  out-of-set-parent rows; a cycle renders at root level. Inline columns and rules as on a table.
- `timeline-view.tsx`: a day-granularity ruler in the space's zone, bars from `date_property` to
  `end_date_property` (or one day), optional lanes from `group_by`, horizontal scroll.
- `pivot-view.tsx`: option-order rows and columns with a trailing "No value", cells computed
  through `lib/aggregate`, a totals row always and a totals column only when a column property
  splits the grid; cells are read-only.
- `table-view.tsx` and `board-view.tsx`/`gallery-view.tsx` render `rules` as `data-tone` on the row
  or card. `row_height` steps table/list padding; the coarse-pointer 44 px floor wins. `pinned`
  stacks sticky left offsets after the title.

### Record layout

- `object-panel.tsx` orders its fields by `layout.fields` when present, hides unlisted members, and
  falls back to membership order when absent. Views, CSV, search and the palette never read the
  layout.
- The record's Manage sheet edits the layout: reorder, show/hide, and **Reset to type order**
  (`PATCH` `layout: null`). Add property appends the new key to the layout when one exists.
- `api/queries.ts` carries `layout` in `UpdateType`; the server's `PatchTypeRequest.layout` is
  `Option<Option<RecordLayout>>` (`null` clears) and `TypeDetail` echoes it.

### Relation preview

- `routes/values.rs` builds `targets: [{id, text}]` for a relation whose property carries
  `preview`, in both the detail and list reads. `text` is the preview value rendered through the
  value grammar; a missing target stays missing exactly as `label` reports it. `label` and CSV do
  not change.
- `RelationField`, table cells, list cells and tree cells prefer `targets` and render
  `Title · text`; when `targets` is absent they keep `relationChips`' label-split fallback.
- The relation authoring block in `components/schema/` gains a **Preview** select over the target
  type's stored, non-computed, non-relation properties.

### Queries

- `routes/queries.rs` owns CRUD and the results read; `routes/mod.rs` merges it; `watcher.rs`
  reloads `SpaceFileKind::Query` and echoes `query.saved` / `query.deleted`.
- Key minting is `key_from_name`; a duplicate name or key is a `409`; a type that does not exist,
  a condition a type does not carry, and a non-`title`/`updated_at` sort are `422`s naming the
  field.
- The results route reads every named type with `query::apply`, merges the per-type outputs by the
  query's sort order (then `updated_at`, then id), slices `offset..limit`, and answers
  `{query, total, offset, limit, has_more, objects}` with existing `SummaryJson` rows whose
  `values` are empty.
- The web's `/s/:spaceId/queries` page lists, creates, edits and runs queries; the palette runs
  them by name; `use-space-events` invalidates on the two query events.

## Checkpoints

Every checkpoint: **Gate: both.** Each names content, acceptance and files.

### Checkpoint 1 — Schema 9 in the core

- `crates/core/src/lib.rs`: `FORMAT_VERSION = 9` and its pinned unit test.
- `crates/core/src/model.rs`: `ViewKind::{List, Pivot, Tree, Timeline}`; `ViewDef` fields
  `rules: Vec<Rule>`, `row_height: Option<RowHeight>`, `pinned: Option<u8>`,
  `row_property: Option<String>`, `column_property: Option<String>`, `metric: Option<Metric>`,
  `parent_property: Option<String>`, `end_date_property: Option<String>` — each
  `skip_serializing_if` when absent or empty; `Rule { when: Filter, tone: Tone }`,
  `Tone::{Accent, Warning, Danger}`, `RowHeight::{Compact, Regular, Relaxed}`,
  `Metric { kind: SummaryKind, property: String }`, `MAX_RULES = 10`, `MAX_PINNED = 3`;
  `RecordLayout { fields: Vec<String> }` and `TypeDef.layout: Option<RecordLayout>`;
  `PropertyDef.preview: Option<String>`; `QueryDef { key, name, types, filter, sorts }`,
  `MAX_QUERIES = 50`, `MAX_QUERY_TYPES = 20`, `MAX_QUERY_NAME_LEN = 80`.
- `crates/core/src/markdown.rs`: the writer emits schema 9; no legacy rewrite (8 → 9 is
  additive); `parse_query` / `serialize_query`.
- Store grammar: `QUERIES_DIR`, `SpaceFileKind::Query`, the `classify` arm, `query_path`, the
  `create` directory and the `list_files` collector.
- `SpaceIndex` loads queries into `BTreeMap<String, QueryDef>` with `queries()` /
  `query_def(key)` accessors and a `reload_file` arm.
- Fixtures: one type fixture exercising every new kind and field, one property fixture with
  `preview`, one `fixtures/queries/*.yml`, and the existing future-schema fixture moves from
  schema 9 to schema 10 so it stays refused. The five `invalid/` fixtures land in checkpoint 2
  with the validators that refuse them.

**Acceptance:** `cargo test -p thing-core` green including the new round-trips; a schema-8 fixture
still parses; a schema-9 file with a legacy `kind: table` view is byte-identical under round-trip.

**Files:** `crates/core/src/{lib,model,markdown,index}.rs`, `crates/core/src/store/{mod,fs}.rs`,
`crates/core/tests/fixtures/**`, `crates/core/tests/roundtrip.rs`.

### Checkpoint 2 — Validation, guards and rewrites

- `crates/core/src/validate.rs`: the per-kind rules above, `validate_layout`, `validate_preview`,
  `validate_query`, and the extended `dependent_views`.
- `crates/core/src/store/{mod,fs}.rs`: `prune_view_fields`, `remove_property_from_type` and
  `rename_property_key` per the blast-radius table, including the query files.
- `crates/core/src/index.rs`: `query_problems` and `preview_problems` in `Problems`, with entries
  mirroring `ComputedProblem`.
- `crates/core/src/csv.rs`: nothing new; a preview or layout key never joins a CSV column.
- Tests: every refusal sentence pinned; `invalid/` gains a calendar carrying `rules`, a pivot
  without `row_property`, a tree whose parent is `multi`, a layout naming a ghost key, and a query
  sorting by a property key; `tempfile` store tests for rename, prune and query round-trip;
  `view_problems` reports a hand-edited pivot without `row_property`.

**Acceptance:** a hand-edited pivot without `row_property` is reported and the space loads;
removing a pivoted property is a `409` even with `force=true`; renaming a key rewrites every new
reference and every query condition; an optional reference is cleared, never refused.

**Files:** `crates/core/src/{validate,store/mod,store/fs,index}.rs`,
`crates/core/tests/fixtures/**`, `crates/core/tests/roundtrip.rs`.

### Checkpoint 3 — Server surface

- `crates/server/src/routes/views.rs`: `CreateViewRequest` / `PatchViewRequest` gain every new
  field (`double_option` for each clearable; `rules` whole-list); create defaults per kind — list
  and tree copy the default view's columns as a table does, while pivot and timeline start empty;
  kind-specific keys come only from the request.
- `crates/server/src/routes/types.rs`: `PatchTypeRequest.layout` (`Option<Option<RecordLayout>>`,
  `null` clears), `TypeDetail` gains `layout`, and the removal guard names the new fields.
- `crates/server/src/routes/properties.rs`: `check_shape` validates `preview`.
- `crates/server/src/routes/values.rs`: `value_columns` per decision 12.
- `crates/server/src/routes/queries.rs` (new): CRUD, results, key minting, the `MAX_QUERIES` cap,
  `409`s, and the `query.saved` / `query.deleted` broadcasts; merged in `routes/mod.rs`.
- `crates/server/src/watcher.rs`: reloads `SpaceFileKind::Query` and echoes the same events.
- `crates/server/src/routes/spaces.rs`: the health read carries `query_problems` and
  `preview_problems`.
- Tests: inline `oneshot` HTTP tests create each kind, refuse a calendar `rules` patch with `422`,
  guard removals with `409`, and cover query CRUD and results.

**Acceptance:** every new kind round-trips through the API; a bad field is a `422` naming its
path; a guarded removal is a `409`; a saved query's results merge two types in the requested order.

**Files:** `crates/server/src/routes/{views,types,properties,values,queries,spaces,mod}.rs`,
`crates/server/src/watcher.rs`.

### Checkpoint 4 — Web data and the List kind, end-to-end

- `web/src/api/types.ts`: the `ViewKind` union grows; `ViewDef` / `UpdateView` fields,
  `RuleDef` / `Tone` / `RowHeight` / `Metric`, `RecordLayout`, `QueryDef`.
- `web/src/components/views/view-tabs.tsx`: `KINDS` gains List/Pivot/Tree/Timeline (labels List,
  Pivot, Tree, Timeline; lucide `Rows3`, `Grid3x3`, `ListTree`, `GanttChart`) and the create form
  gains per-kind fields (pivot "Pivot rows by" — required; tree "Parent relation"; timeline
  date/end/lane selects).
- `web/src/components/views/view-settings.tsx`: table (Group by, Row height, Pinned, Rules) and
  list (Group by, Row height, Rules) panels.
- `web/src/components/views/rules-editor.tsx` (new): the shared `filter-conditions` rows plus a
  tone chip select.
- `web/src/components/views/list-view.tsx` (new): title and inline `columns` values, grouped
  sections through `groupRows`, `row_height`, and `data-tone` from the first matching rule.
- `web/src/components/views/table-view.tsx`: grouped sections when `group_by` is set; its scope
  line says the grouping covers the returned page.
- `web/src/components/type-table.tsx`: the kind switch gains `list`.
- Tests: selection, create, list rendering and table grouping; browser pass shows a saved grouped
  list view surviving reload.

**Acceptance:** a saved list view groups by a select, steps its row height and tints a matching
row; the table groups without changing its total order; the view strip and create sheet name the
new kind.

**Files:** `web/src/api/types.ts`, `web/src/components/views/{view-tabs,view-settings,rules-editor,
list-view,table-view}.tsx` (+ tests), `web/src/components/type-table.tsx`,
`web/src/content/changelog.ts`.

### Checkpoint 5 — Tree and Timeline, end-to-end

- `web/src/components/views/tree-view.tsx` and `timeline-view.tsx` (new) over one `useObjects`
  read; `lib/views.ts` gains `treeRows(rows, parentProperty)` and the span helper.
- `viewSheetPanels`: tree gets columns and sort; timeline gets sort only.
- Tests pin root/child placement and the cycle fallback; browser pass over the seeded schedule
  type.

**Acceptance:** a tree puts children under their parent, lifts a cycle to the roots and hides no
row; a timeline draws a single-day bar without an end date and a spanning bar with one, with lanes
in option order.

**Files:** `web/src/components/views/{tree-view,timeline-view}.tsx` (+ tests),
`web/src/lib/views.ts`, `web/src/components/views/view-sheet.tsx`,
`web/src/content/changelog.ts`.

### Checkpoint 6 — Pivot, end-to-end

- `web/src/components/views/pivot-view.tsx` (new): option-order rows and columns, the "No value"
  lane, cells through `lib/aggregate`'s summarizer over the bucket, and the totals row and column.
- `viewSheetPanels`: sort only.
- Cells are read-only (decision 4).
- Tests pin bucket counts and the count/sum metric; browser pass.

**Acceptance:** a pivot of count and of sum over two selects prints the same totals as the table
footer over the same rows; a record with no value lands in "No value"; no cell is editable.

**Files:** `web/src/components/views/pivot-view.tsx` (+ test), `web/src/components/views/
view-sheet.tsx`, `web/src/content/changelog.ts`.

### Checkpoint 6.5 — View settings depth

Web only, schema 9, no route or format change; `UpdateView` already accepts every field.

- `web/src/components/views/view-settings.tsx` gains one per-kind block in the General panel:
  - **Pivot**: Rows, Columns, Measure (record count or a property) and Summary (the measure's
    kind), writing `row_property`, `column_property: null` and `metric: null` on clear.
  - **Tree**: Parent relation, writing `parent_property`, refusing an empty choice.
  - **Timeline**: Date property, End date property and Lanes, matching the create form.
- `web/src/components/views/view-tabs.tsx`: the pivot's create form gains the same Columns,
  Measure and Summary fields, so a two-select pivot with a measure is creatable without the API.
- The measure authoring is one shared component — record count or a stored property, with the
  summary choices the format offers — reused by the create form and the General panel.
- `web/src/components/views/pivot-view.tsx`: the totals column renders only when a column property
  splits the grid; the one-column grid keeps its rows and totals row without the duplicate margin.
- `SETTINGS_BLURB` and the sheet's copy name what each panel now edits.
- Tests pin the create payloads, the PATCH bodies, the totals-column rule and a recovered
  missing reference; a browser pass edits a pivot, a tree and a timeline in place.

**Acceptance:** a pivot over two selects with a sum measure is creatable and editable through the
sheet alone; changing a tree's parent or a timeline's dates repairs the view without a reload; the
one-column pivot no longer prints an "All records" column beside an identical "Total" column.

**Files:** `web/src/components/views/{view-settings,view-tabs,pivot-view}.tsx` (+ tests),
the new shared measure authoring component, `web/src/components/views/view-sheet.tsx`,
`web/src/content/changelog.ts`.

### Checkpoint 6.6 — Property management UX

Web only, schema 9, no route or format change. The audit covers every stored format: text, number,
checkbox, date, datetime, select, multi-select, url, email, relation, recurrence, file, image,
attachments and member.

- **The view column is a choice, not a side effect.** `add-property.tsx` asks "Show in this view"
  only when the view carries columns (table, list, tree), on by default for a table and off for
  the others, and skips the view stage otherwise; `object-panel.tsx` stops silently adding a
  table column after a record-page add.
- **Select options at creation.** The add sheet carries the existing `OptionEditor` for
  select and multi-select, sending `optionInputs` with the create; the schema page's create form
  and the add sheet no longer diverge.
- **The format grid has no orphan.** The fifteen stored format cards fill their last row at every
  width, and choosing a format brings the configuration beneath it — display, validation, options,
  relation or membership — into view.
- **Generated and calculated read as what they are.** `manage-properties.tsx` renders schedule
  keys as locked rows with a plain sentence and no blank gap where Edit and Remove would sit,
  and keeps formula and rollup properties in the editable list with their kind beside the format.
- The audit produces one format matrix — which fields each format needs, which are optional, what
  a new record defaults to, and what stays editable after values exist — and the add sheet, the
  schema page and the property editor follow it.
- Tests pin the view-column choice and its absence on non-column kinds, options in the create
  payload, the orphan-free grid, the post-format focus and the locked generated row; a browser
  pass over every format.

**Acceptance:** adding a property from a board, gallery, calendar, pivot or timeline view never
writes that view's columns; a select property is created with its options in one pass; the format
grid's last row is full at 390, 768 and 1440; every generated row reads as locked rather than
misaligned.

**Files:** `web/src/components/{add-property,manage-properties,object-panel}.tsx` (+ tests),
`web/src/components/schema/{computed-fields,option-editor,property-editor,property-list}.tsx`
(+ tests), `web/src/lib/schema.ts`, `web/src/content/changelog.ts`.

### Checkpoint 7 — Table craft

- Rules render on all five row-bearing kinds; board cards and gallery tiles gain `data-tone` here.
- `row_height` steps table and list padding with the 44 px floor winning on coarse pointers.
- `pinned` stacks sticky left offsets after the title in `table-view.tsx`.
- Tests pin first-match tone and pinned offsets; browser pass at 390/768/1440 in both schemes.

**Acceptance:** the first matching rule decides a row's tone on every legal kind; a pinned column
stays put while the rest scroll; relaxed density never drops a phone target below 44 px.

**Files:** `web/src/components/views/{table-view,list-view,board-view,gallery-view,tree-view}.tsx`,
`web/src/lib/views.ts`, `web/src/styles/globals.css`, `web/src/content/changelog.ts`.

### Checkpoint 8 — Record layout

- `object-panel.tsx` orders and hides fields through `layout.fields` when present.
- The record page's Manage sheet becomes layout editing (reorder, show/hide, **Reset to type
  order** PATCHes `layout: null`); Add property appends to the layout when it exists.
- `api/queries.ts` carries `layout` in `UpdateType`.
- Tests pin hidden fields staying in the table and CSV; browser pass shows a hidden field absent
  from the record sheet and present in the table.

**Acceptance:** hiding a field removes it from the record sheet only; views, CSV, search and the
palette still see it; Reset restores membership order.

**Files:** `web/src/components/object-panel.tsx`, `web/src/components/manage-properties.tsx`,
`web/src/components/add-property.tsx`, `web/src/api/{types,queries}.ts`,
`web/src/content/changelog.ts`.

### Checkpoint 9 — Relation preview

- `values.rs` emits `targets` when the property carries `preview`, in detail and list reads.
- The relation chip surfaces — `RelationField` and table/list/tree cells — prefer `targets` and
  render "Title · text", falling back to `relationChips`.
- The relation authoring block in `components/schema/` gains a Preview select over the target
  type's stored, non-computed, non-relation properties.
- Tests pin the `targets` payload and the chip text and fallback; browser pass.

**Acceptance:** a relation whose property carries `preview: due_date` reads `Monstera ·
2026-11-30` in the sheet and every cell; removing the preview restores the bare title; CSV keeps
the ids.

**Files:** `crates/server/src/routes/values.rs`, `web/src/api/types.ts`,
`web/src/components/property-field.tsx`, `web/src/components/views/{table-view,list-view,
tree-view}.tsx`, `web/src/components/schema/` (the relation definition form),
`web/src/content/changelog.ts`.

### Checkpoint 10 — Queries, web

- Router gains `/s/:spaceId/queries` and `/s/:spaceId/queries/:queryKey`.
- `space-nav.tsx` and `nav-order.ts` gain a Queries entry after `schedule` (lucide `TextSearch`).
- `pages/queries.tsx` (new): one shared page header, a ledger of saved queries, a create/edit sheet
  (name, type multi-select, condition rows, title/`updated_at` sorts, delete), and a results ledger
  (title, a type chip linking to the type page, `updated_at`).
- The palette runs queries by name.
- `api/queries.ts` hooks invalidate on `query.saved` / `query.deleted` through
  `use-space-events`.
- Tests cover list, create, edit and run; browser pass creates a two-type query and reopens it
  from the palette.

**Acceptance:** a two-type query saves, survives reload, opens its results with type chips, and
receives a deletion without a manual refresh.

**Files:** `web/src/router.tsx`, `web/src/pages/queries.tsx` (+ test),
`web/src/components/space-nav.tsx`, `web/src/lib/nav-order.ts`,
`web/src/components/command-palette.tsx`, `web/src/api/queries.ts`,
`web/src/content/changelog.ts`.

### Checkpoint 11 — Version, docs and the `0.10.0` release

- `Cargo.toml`, `web/package.json`, `web/package-lock.json` → `0.10.0`.
- `web/src/content/changelog.ts`: `Unreleased` becomes `0.10.0`, grouped **Views that read
  deeper** (list, pivot, tree, timeline), **A table that answers** (grouping, rules, row height,
  pinned), **The record page you choose** (layout), **Chips that say more** (relation preview),
  **Ask across types** (saved queries) — one sentence per item.
- `docs/ROADMAP.md`: M10 marked landed at `0.10.0`, schema 9, pointing here; the revision stack
  gains the release note.
- `AGENTS.md`: the current-state paragraph and test count; the plan table already carries this
  file's row.
- `README.md`: the schema clause.
- `DESIGN.md`: a **Views that answer** passage — grouped ledgers, tone rules, the pivot grid and
  the queries ledger; `.impeccable/design.json` refreshed only where the surface inventory
  changed.
- `scripts/seed.sh`: one view of each new kind where the demo supports it — a list grouped by an
  existing select, a pivot over two existing selects, a timeline over the scheduled type's
  `due_date`, a tree over a new single self-relation `parent` added to the scheduled type, and one
  saved query over two seeded types sharing a condition key. Adapt keys mechanically to what
  `seed.sh` actually seeds.
- Release QA: a contact sheet at 390/768/1024/1440 in both schemes under
  `.impeccable/critique/`, reduced-motion and keyboard-only, and plainly no physical touch device
  attached.

**Acceptance:** both gates green; the changelog's newest entry is `0.10.0`; no new surface clips at
any width.

**Files:** version files, changelog, `docs/ROADMAP.md`, `AGENTS.md`, `README.md`, `DESIGN.md`,
`.impeccable/design.json`, `scripts/seed.sh`, `.impeccable/critique/`.

## Critical files & anchors

| File | Role |
|---|---|
| `crates/core/src/model.rs` | `ViewKind`, `ViewDef`, `Rule`/`Tone`, `RowHeight`, `Metric`, `RecordLayout`, `PropertyDef.preview`, `QueryDef` |
| `crates/core/src/validate.rs` | `validate_views`/`validate_view` per-kind rules, `dependent_views`, `validate_layout/preview/query` |
| `crates/core/src/store/mod.rs` + `fs.rs` | `prune_view_fields`, `remove_property_from_type`, `rename_property_key`, `SpaceFileKind::Query`, the queries dir grammar |
| `crates/core/src/index.rs` | Query loading and the `query_problems` / `preview_problems` lists |
| `crates/core/src/markdown.rs` | Schema 9 writer, `parse_query` / `serialize_query` |
| `crates/server/src/routes/views.rs` + `queries.rs` (new) | View DTO growth, query CRUD/results, `query.saved` / `query.deleted` |
| `crates/server/src/routes/values.rs` | `value_columns` and the relation `targets` |
| `web/src/api/types.ts` | The DTO mirrors for every new field |
| `web/src/components/views/` | `view-tabs.tsx` `KINDS`, `view-settings.tsx` panels, `rules-editor.tsx`, the four new renderers |
| `web/src/lib/views.ts` | `groupRows`, `treeRows` and the timeline span helper |
| `web/src/pages/queries.tsx` | The saved-query ledger and results |

## Verification

Both gates, from the repository root and `web/`, every checkpoint:

```sh
cargo build --workspace
cargo test --workspace
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings

cd web && npm run test:run && npm run lint && npm run typecheck && npm run build
```

Browser QA, with a running dev server and the seeded Garden space:

```sh
cargo run -p thing-server        # 127.0.0.1:8080
cd web && npm run dev            # 127.0.0.1:5173
```

- `/s/<space>/t/plant`: a saved list view grouped by room survives a reload; a rule tints the
  matching row; the pivot prints its totals; the tree nests a child and lifts a cycle; the
  timeline draws one-day and spanning bars.
- The same page at 390 wide: the grouped sections stack, the timeline scrolls horizontally, the
  pivot and its totals scroll without clipping, and no target drops below 44 px.
- `/s/<space>/t/plant/<record>`: a layout-hidden field is absent from the sheet and still present
  in the table; a chip reads "Title · preview"; Manage restores the type order.
- `/s/<space>/queries`: create a two-type query, reopen it from the palette, and see a deletion
  arrive without a refresh.
- Keyboard-only and both schemes: every new control is reachable and every refusal is announced.

Automated gates stay under **Verified**; the manual walkthrough stays under **Test it**.

## Assumptions & contingencies

- **A `0.9.x` binary cannot read a schema-9 file that uses a new key.** That is the same guard as
  a future schema and is named in the release notes. No downgrade path is built.
- **The four new kinds reuse the flat rows read.** If a pivot's totals ever need a server-side
  aggregate, the change is a new read, not a weaker client rule; `0.10.0` does not need it.
- **Timeline bars are day-granularity in the space's zone.** Hour bars are out (decision 6).
- **A cycle in a tree is a value state, not a schema error.** It renders at root level and never
  enters `problems()`, because a parent relation may legally describe a cycle.
- **`SummaryKind::fits` covers every pivot metric `0.10.0` needs** — `title` accepts only `rows`,
  exactly the footer rule. A new measure is a later decision.
- **The layout's `title` exclusion is mechanical.** The record's title is its header, not a
  property; `fields` holds declared members and generated schedule keys only.
- **The plan may meet a Base UI or `useObjects` detail** (a select that swallows a click, a
  grouped table's sticky offsets). Settle it in place and record it under **Decisions taken**; do
  not change a locked decision.

## What M11 inherits

M10.1's charts and overview reuse the pivot's metric grammar and the queries read: a chart is a
saved view over the same rows, and the overview pins views and queries rather than inventing a
block canvas. M11's agent surface reads the same view and query definitions the web does, so every
rule in this milestone is enforced in the core, not in a renderer.
