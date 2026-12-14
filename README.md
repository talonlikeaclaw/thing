# thing

A self-hosted app for tracking things with your own schema. You define types and properties,
create records, and track them over time, alone or with other people in a shared space. Changes
reach other open clients in the space over a WebSocket without a reload. Each record and its schema
are stored as files on disk.

`thing` uses a spreadsheet model: **type = table, property = column, record = row, value = cell**.
You define the schema, and a property can also be a relation, formula or summary.

[![CI](https://github.com/talonlikeaclaw/thing/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/talonlikeaclaw/thing/actions/workflows/ci.yml)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/table-dark.webp">
  <img src="docs/assets/table-light.webp" alt="The Plants table in thing: property columns, calculated columns, saved views, and a totals band">
</picture>

<p align="center"><em>The Plants type in the Garden demo space, with property columns, two calculated columns, nine saved views and a totals row.</em></p>

## Summary

- **Markdown storage.** One record is one `.md` file with YAML frontmatter. Attachment bytes are
  stored beside it. You can back up a space with `rsync`, search it with `grep`, version it with
  `git`, or edit its files in another editor.
- **User-defined schema.** Types and properties are created and changed in the app. Adding a
  property does not require a migration step, and a text column can be converted into a relation
  to a new type. A property can state the rules its values must hold, a type can require or
  prefill one, and a column can name a person in the space.
- **Saved views.** The same records can be shown as a table, a board, a gallery, a calendar, a
  list, a pivot, a tree or a timeline, with saved columns, filters, sorts, grouping, tone rules,
  row height and pinned columns.
- **Record pages.** Each type saves the fields a record page shows and their order; hidden fields
  stay in tables, filters, search and CSV. A relation can show one value from the linked record
  beside its title.
- **Saved queries.** A query reads records from one or more types under one filter and one order.
  Open it from the Queries page or the command palette.
- **Journal and calendar.** A space can name a daily type, so each day is a record with its own
  address; a Calendar shows the month's notes beside the work due each day.
- **Self-hosted and shared.** One container serves the app. Accounts are stored in SQLite; space
  content stays in files. Spaces have owner, editor and viewer roles.

## Quick start

Docker and git are the only prerequisites.

```sh
git clone https://github.com/talonlikeaclaw/thing.git
cd thing

# On plain-HTTP localhost the session cookie must not be Secure.
echo 'THING_COOKIE_SECURE=false' > .env

docker compose up --build
```

Open **http://127.0.0.1:8080** and register. The first account on a fresh install becomes the
owner; later accounts join through a space invite link. `./data` holds all application state,
including the accounts database, markdown files and attachments, so back it up. Behind HTTPS,
leave `THING_COOKIE_SECURE` at its `true` default.

The image is also published as `ghcr.io/talonlikeaclaw/thing:latest`; the
[development guide](docs/DEVELOPMENT.md#production-container) covers the `docker run` security
settings, reverse proxies and every environment variable.

## The model

| Concept | Excel | Where it lives |
|---|---|---|
| **Type** | A table | `types/<key>.yml` — properties, schedule configuration and saved views |
| **Property** | A column | `properties/<key>.yml` — format, options, formula or summary |
| **Record** | A row | `objects/<type>/<slug>.md` — frontmatter plus one markdown body |
| **Value** | A cell | A frontmatter key; an unset value is an absent key, never `null` |
| **View** | A saved layout | A block in the type's `.yml`; the selected view is in the URL |
| **Query** | A cross-table filter | `queries/<key>.yml` — types, one filter and one order |

A record on disk — `spaces/<uuid>/objects/plant/monstera-in-the-study.md`:

```
---
schema: 9
id: 01a1fff5-cf5d-73bd-8f81-f2e993ef20c0
type: plant
title: Monstera in the study
icon: 🪴
properties:
  room: kitchen
  light: medium
  price: 18.0
  recurrence: { kind: days, every: 7 }
  tags: [easy, indoors]
---

Watered this week, new leaf unfurling at the top. Sits beside the
[[plant/Fiddle-leaf fig]].
```

The UUID is the identity, so renaming or moving the file does not break a link. Property and type
keys are stable slugs; display names can be changed. If you edit a file in another editor, the
running app notices the change.

<p align="center">
  <img src="docs/assets/record-dark.webp" alt="A record with its saved field layout, a formula, a summary, a relation preview, links and a markdown body">
</p>
<p align="center"><em>Monstera's record, with its saved field order and a relation preview on Related plant.</em></p>

## Features

### Types & properties

- Types and properties are edited from a record or the **Types & properties** page, both
  searchable. Formats cover text, number, checkbox, date, date-time, select, multi-select,
  relation, recurrence, URL, email, file, image and attachments; `list` is computed-only.
- A calculated property is a **formula** over the record (`days(last_completed_at, today())`,
  `price * quantity`) or a **summary** over linked records (`count`, `sum`, `min`, `max`, `list`).
  It is read-only and recomputed on read.
- A relation can show one stored property of its target beside the title (`Title · value`).
  Renaming a property updates every reference and is refused while a referenced property is named.
- A type saves the fields its record page shows and their order. Adding a property asks whether the
  current view gets a column; a property added from a record joins its layout.

### Views

- Named views: a table, board, gallery, calendar, list, pivot, tree over a self-relation or
  timeline. Each saves columns, filters, sorts, grouping, tone rules and row height; the selected
  view is in the URL.
- Tables group rows under a select property's options, keep the group heading visible while
  scrolling sideways, pin up to three property columns and total the visible rows. Saved tone
  rules tint a whole row or card; the first matching rule wins.
- Lists show a title-led summary with labelled facts and a count chevron. Pivots cross two selects
  with totals and an optional measure. Trees nest under their parent relation; timelines draw
  dated records on a day ruler with optional lanes.
- Tables support paging, multi-select, bulk edits, duplicate and move-to-trash with Undo. Tab moves
  between cells; Shift with an arrow selects a range that copies as a spreadsheet block or
  markdown table.

<p align="center">
  <img src="docs/assets/list-dark.webp" alt="The Plants type in a grouped List view with Study rows tinted by a saved tone rule">
</p>
<p align="center"><em>The By room list view, grouped by Room with a saved tone rule on Study rows.</em></p>

### Queries

- A saved query reads one to twenty types under one filter and one title or update order; it
  lives in `queries/<key>.yml` inside the space.
- The Queries page lists each query with its types and condition count, and opens a result ledger
  of record titles, type chips and update dates. Each query edits its name, types, conditions and
  order in one sheet.
- `Cmd/Ctrl+K` opens a saved query by name, and saved or deleted queries update open pages
  without a reload.

<p align="center">
  <img src="docs/assets/queries-dark.webp" alt="The Study this week saved query results across Plant and Chore">
</p>
<p align="center"><em>The Study this week query, reading Plant and Chore records with room Study.</em></p>

### Schedules

- A scheduled type has a due date and repeat interval. Completing a record advances the due date,
  records the completion and appends a revision.
- Due, overdue and today are calendar days in the space timezone. The rail shows an overdue count;
  Schedule lists overdue, today and upcoming records; the Calendar shows due work on each day.
- Reminders are in the app only; there are no emails, push notifications or background jobs.

### Writing and search

- A record has one markdown body. The editor has a toolbar, shortcuts, `/` commands, `[[`
  autocomplete and a split preview.
- `[[Type/Title]]` links resolve against live titles; the Links panel and space graph show
  outgoing links, relation targets and mentions.
- `Cmd/Ctrl+K` searches titles and bodies and lists types, spaces, actions and saved queries. `C`
  opens quick capture; `?` lists all shortcuts.

<p align="center">
  <img src="docs/assets/mobile-capture-light.webp" width="300" alt="The quick-capture sheet on a phone">
</p>

### Files and spaces

- Files and images attach to a record or live in a set property. Bytes are stored under `files/`
  by SHA-256, with thumbnails, covers, a lightbox and a space library that lists the records using
  each file.
- An owner can rename or delete a space, change its timezone and accent, and collect unused bytes.
  CSV export, templates and dry-run import are included.

The complete feature list is in [`docs/FEATURES.md`](docs/FEATURES.md).

## Architecture

```mermaid
flowchart LR
  browser["React 19 SPA<br/>Vite · TanStack Query"]
  server["thing-server<br/>Axum · HTTP + WebSocket"]
  core["thing-core<br/>model · validation · query · formulas"]
  disk[("space directory<br/>markdown + YAML + files/")]
  accounts[("accounts.sqlite<br/>users · sessions · invites")]
  browser <-->|same-origin API and live changes| server
  server --> core
  core <--> disk
  server <--> accounts
```

`thing-core` contains the domain model, file format, validation, query engine, schedule arithmetic
and formula evaluator. `thing-server` is the HTTP shell; a CLI, a Tauri desktop shell (wrapping
the same SPA bundle) and an MCP server can link the same core. The server builds an in-memory index
from the markdown files and can rebuild it, so the files remain canonical and the database holds
only accounts.

## Development

Rust `1.98.1` and Node 24.

```sh
THING_DATA_DIR=./data cargo run -p thing-server   # API on 127.0.0.1:8080

cd web && npm ci && npm run dev                   # SPA on localhost:5173, proxying /api

# With the server running, build the Garden demo space through the HTTP API.
THING_DATA_DIR=./data THING_SEED_PASSWORD=choose-a-real-one scripts/seed.sh

# Gates
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cd web && npm run test:run && npm run lint && npm run typecheck && npm run build
```

The seed builds the Garden demo with nine Plant views (including a grouped list, a pivot, a
timeline and a parent tree) and one saved query over Plant and Chore.

`docs/DEVELOPMENT.md` covers the dev container, LAN and Tailscale access, the production image's
security settings and environment variables, CSV through `curl`, the Semgrep scan, the reindex
command and the account CLI.

## Documentation

| Document | What it covers |
|---|---|
| [`docs/FEATURES.md`](docs/FEATURES.md) | Every shipped feature in detail |
| [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) | Build, seed, test, containers, CSV, security |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | Milestones and what is landed |
| [`PRODUCT.md`](PRODUCT.md) | Users, positioning, principles, durable constraints |
| [`DESIGN.md`](DESIGN.md) | The Night Glass visual direction |
| [`AGENTS.md`](AGENTS.md) | Repository rules for agents working in the tree |

## Status

`0.10.0`, schema 9. Every schema-1…8 file still loads. `thing` is pre-1.0: the file format is
versioned, an unknown schema is refused rather than guessed at, and CI runs the Rust and web gates
plus Semgrep on every push.

## License

`thing` is licensed under the GNU Affero General Public License, version 3 only
(AGPL-3.0-only). See [`LICENSE`](LICENSE).
