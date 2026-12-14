/**
 * User-facing release notes. New releases group their changes under a few
 * sections, each item a bold claim and the context behind it. Older entries
 * keep the flat `highlights`/`details` shape. Update this list in the same
 * commit that bumps `web/package.json`; the footer reads that version.
 */
export interface ChangelogItem {
  /** The short, bold claim a reader scans first. */
  lead: string;
  /** What changed, and why it matters in use. */
  body: string;
}

export interface ChangelogSection {
  title: string;
  /** One sentence on the problem this group solves. */
  intro?: string;
  items: ChangelogItem[];
}

export interface ChangelogEntry {
  /** A released version, or `Unreleased` for work on the next one. */
  version: string;
  title: string;
  /** The release's opening paragraph, before any group. */
  summary?: string;
  /** The publication day, shown in the release masthead. */
  date?: string;
  /** Grouped changes for a release that tells a story. */
  sections?: ChangelogSection[];
  /** Flat headline changes, for entries written before sections existed. */
  highlights?: string[];
  /** Supporting changes folded behind a disclosure, in the older shape. */
  details?: string[];
  upcoming?: boolean;
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "Unreleased",
    title: "New views, settings and list surfaces",
    upcoming: true,
    summary:
      "Adds List, Pivot, Tree and Timeline views, grouping in tables and lists, one view settings panel, shared card layouts for managed lists, and glass buttons on the overview.",
    sections: [
      {
        title: "Views",
        intro: "New view kinds, grouping and their settings.",
        items: [
          {
            lead: "List view",
            body: "A List view shows the record title, the first saved columns as labelled facts, row actions and a count chevron.",
          },
          {
            lead: "Due state in List rows",
            body: "A scheduled record shows its due phrase and a Complete button in its List row.",
          },
          {
            lead: "List row actions",
            body: "A List row can complete, duplicate or trash a record without opening it.",
          },
          {
            lead: "Complete button",
            body: "The Complete button uses the space's accent and the type's own verb.",
          },
          {
            lead: "Narrow List rows",
            body: "A narrow window or a phone keeps two facts and the count chevron.",
          },
          {
            lead: "Table grouping",
            body: "A table groups rows under a select property's options, with a No value section for unset records.",
          },
          {
            lead: "Group headings stay put",
            body: "A grouped table keeps each section's title in view while the columns scroll sideways.",
          },
          {
            lead: "List grouping",
            body: "A List groups the same way and saves its row height and tint rules.",
          },
          {
            lead: "Tint rules on every view",
            body: "A rule's tone marks matching records in a table, board, gallery, list or tree, and the first matching rule decides the colour.",
          },
          {
            lead: "Row height",
            body: "A table or list saves compact, regular or relaxed rows, and a phone keeps every target finger-sized.",
          },
          {
            lead: "Pinned columns",
            body: "A table can freeze up to three property columns beside the title while the rest scroll sideways.",
          },
          {
            lead: "Row pills",
            body: "Every table row, the header, the section headings and the summary sit as rounded, bordered pills separated by 6px gaps inside a padded tray in one matte card; a section heading spans the visible width, so no scroll position leaves a square-cut band.",
          },
          {
            lead: "Alternating columns",
            body: "Inside a row, every other column takes a subtle darker step, and the header labels and summary cells take the same step over their band, so the eye keeps its place across a wide screen on desktop and phone.",
          },
          {
            lead: "Header and summary inset",
            body: "The header and summary text now sits a hair in from the column rule.",
          },
          {
            lead: "One corner through the frame",
            body: "The table card and its tray follow the header pill's corner plus their insets, so the border keeps one width through the top corners on desktop and phone.",
          },
          {
            lead: "Centered header titles",
            body: "Every header title centers in its cell, so a long label that wraps no longer leaves the other column titles off-center.",
          },
          {
            lead: "Phone table edges",
            body: "On a phone, the pinned title, action and summary rails cover the columns sliding under them, so no other column shows through their rounded corners.",
          },
          {
            lead: "Wider view on a phone",
            body: "A phone's title column gives a little width back, so the first property column shows more before the table scrolls.",
          },
          {
            lead: "Summary strip alignment",
            body: "The summary strip's title count sits under the column label and centers vertically with the other summaries.",
          },
          {
            lead: "Pivot view",
            body: "A Pivot view crosses two select properties, one down the rows and one across the columns, in each property's saved option order.",
          },
          {
            lead: "No value lane",
            body: "An unset row or column value falls into a trailing No value lane.",
          },
          {
            lead: "Pivot totals",
            body: "A pivot split by two selects adds a totals row and a totals column.",
          },
          {
            lead: "Pivot measure",
            body: "Pivot cells count records unless the view names a measure property; the cells are read-only.",
          },
          {
            lead: "Pivot settings",
            body: "A pivot's rows, columns and measure are editable in view settings.",
          },
          {
            lead: "Pivot in New view",
            body: "The New view form asks for a pivot's columns and measure.",
          },
          {
            lead: "Tree settings",
            body: "A tree's parent relation is editable in view settings.",
          },
          {
            lead: "Timeline settings",
            body: "A timeline's end date and lanes are editable in view settings.",
          },
          {
            lead: "One-column pivot",
            body: "A pivot with no column select no longer shows a totals column that repeats its only column.",
          },
          {
            lead: "One settings panel",
            body: "Columns and the table summary band are in the view's General settings; the separate Columns tab is gone.",
          },
          {
            lead: "Column totals",
            body: "Each column's row carries the total it prints: off, or the measure its format offers.",
          },
          {
            lead: "Column cards",
            body: "Every column is a card in a recessed tray on phones and on desktop.",
          },
          {
            lead: "Column format chip",
            body: "Each column shows its format chip at the end of its name row; with the summary band on, a phone moves it above the summary.",
          },
          {
            lead: "Column summary",
            body: "Each column's total is a bordered button under its name that opens the measure list.",
          },
          {
            lead: "Glass New property",
            body: "The New property button in the columns list and manage sheet uses the frosted glass style.",
          },
          {
            lead: "Space under New property",
            body: "The New property button has space between it and the first card.",
          },
          {
            lead: "Roomier column rows",
            body: "Column cards have more padding and more space between the name, the summary and the next card.",
          },
          {
            lead: "Column width tip",
            body: "The columns list no longer shows the column-width tip on a phone.",
          },
          {
            lead: "Overview graph well",
            body: "The overview's graph sits in a recessed well under its heading.",
          },
          {
            lead: "Stacked summary on phones",
            body: "A phone puts each column's summary under its format chip at the full card width.",
          },
          {
            lead: "Rail nav links",
            body: "The rail's All spaces link and destination links sit in a recessed tray of cards.",
          },
          {
            lead: "Space selector well",
            body: "The rail's space selector sits in a recessed well.",
          },
          {
            lead: "Space role removed",
            body: "The rail no longer prints the member role under the space selector.",
          },
          {
            lead: "Rail type list",
            body: "The space rail's types sit in a recessed tray of cards.",
          },
          {
            lead: "Rail empty types",
            body: "The rail no longer prints a No types yet line.",
          },
          {
            lead: "Glass header controls",
            body: "The header switches, filters, doors, tabs, day steps and library search use the frosted glass material.",
          },
          {
            lead: "Page header controls",
            body: "Today, Calendar, Library, Schedule and Types & properties put their header controls in a recessed tray.",
          },
          {
            lead: "Journal day rail",
            body: "The journal day rail sits in a recessed tray.",
          },
          {
            lead: "Calendar empty width",
            body: "The Calendar's empty-week message fills the page width.",
          },
          {
            lead: "Type page action tray",
            body: "The type page's Edit type and Properties buttons sit above the New button in the header's recessed tray; a daily Calendar action takes its own row.",
          },
          {
            lead: "Header primary actions",
            body: "The New button on a type page and the New type or New property button on Types & properties sit in the header tray with the other buttons.",
          },
          {
            lead: "Type view controls well",
            body: "The type page's search, View settings and Filter sit in a recessed well.",
          },
          {
            lead: "Glass view controls",
            body: "The type page's search, View settings and Filter use the frosted glass material.",
          },
          {
            lead: "New view form well",
            body: "The New view form sits in a recessed well with its fields on one card.",
          },
          {
            lead: "First-type guidance card",
            body: "The overview's first-type guidance sits in a card on a recessed tray.",
          },
          {
            lead: "Left-hand columns",
            body: "Left-hand mode mirrors the column rows and keeps the actions at the thumb edge.",
          },
          {
            lead: "Tree view",
            body: "A Tree view nests a record under the parent named by its single self-relation, with a chevron for every branch.",
          },
          {
            lead: "Tree row facts",
            body: "A wide Tree row uses the List's title and facts; a phone row shows the title and hierarchy.",
          },
          {
            lead: "Tree cycles",
            body: "Records in a parent loop move to the roots so none disappear.",
          },
          {
            lead: "Timeline view",
            body: "A Timeline view draws each dated record as a bar from its date to its end date, or a single day.",
          },
          {
            lead: "Timeline lanes",
            body: "A timeline groups its bars under a select property's options in saved order.",
          },
          {
            lead: "New view panel",
            body: "New view opens over the page instead of pushing the records down.",
          },
          {
            lead: "View kind descriptions",
            body: "The New view form says what each kind shows.",
          },
        ],
      },
      {
        title: "Record page",
        intro: "Choose the fields a record shows and their order.",
        items: [
          {
            lead: "Fields you choose",
            body: "The record page shows only the fields in its saved layout, in the order you set.",
          },
          {
            lead: "Hidden fields stay available",
            body: "Hiding a field from a record leaves it in the table, filters, search and CSV export.",
          },
          {
            lead: "Reset to type order",
            body: "Reset to type order clears the record layout so every member shows in the type's order again.",
          },
          {
            lead: "Field actions at rest",
            body: "New property, Manage properties and Reset to type order read as frosted buttons before you hover them.",
          },
          {
            lead: "Edit a field's definition",
            body: "A field's pencil in the record's Properties sheet opens its definition, including a relation's preview.",
          },
          {
            lead: "New field joins the record",
            body: "A property added from a record joins that record's layout, so it never lands hidden.",
          },
        ],
      },
      {
        title: "Properties",
        intro: "One property form across the table, the record and the library.",
        items: [
          {
            lead: "A column is a choice",
            body: "Adding a property from a table, list or tree asks whether that view shows a column for it.",
          },
          {
            lead: "Boards keep their cards",
            body: "Adding a property from a board, gallery, calendar, pivot or timeline leaves the view's columns alone.",
          },
          {
            lead: "Record adds stay on the record",
            body: "Adding a property from a record no longer writes a column into the type's saved table.",
          },
          {
            lead: "Options at creation",
            body: "A select or multi-select property takes its options in the Add property sheet, before the definition is saved.",
          },
          {
            lead: "The same form in the library",
            body: "The Types & properties create form offers the same options and display settings as the Add property sheet.",
          },
          {
            lead: "A full format grid",
            body: "The add sheet's format cards fill the last row on a phone instead of leaving one card alone.",
          },
          {
            lead: "Settings follow the format",
            body: "Choosing a format brings its options, display, value rules or relation settings into view.",
          },
          {
            lead: "Schedule fields read as locked",
            body: "The manage sheet marks generated schedule fields with a sentence and a lock instead of leaving a gap where Edit and Remove sit.",
          },
          {
            lead: "One tray in the add sheet",
            body: "The Add property sheet puts its library list, new-definition fields, view choice and membership in the same recessed trays and cards as the manage sheet.",
          },
        ],
      },
      {
        title: "Relations",
        intro: "A linked record can show one of its own values beside the title.",
        items: [
          {
            lead: "Chips that say more",
            body: "A relation's chip reads the linked record's title and the value of the property you pick.",
          },
          {
            lead: "Pick the preview",
            body: "The relation's property form offers the linked type's stored properties as the text after the title.",
          },
          {
            lead: "Title only",
            body: "Choosing Title only returns every chip to the bare title.",
          },
        ],
      },
      {
        title: "Surfaces",
        intro: "Shared card, band and focus treatments across lists and settings.",
        items: [
          {
            lead: "Band tones",
            body: "The schedule strip, Links and History use a distinct band tone instead of a shadow.",
          },
          {
            lead: "Item list trays",
            body: "Member, invite, column, property and manage lists sit in a recessed tray with one card per row.",
          },
          {
            lead: "Member and invite cards",
            body: "Each member and invite is a card in a tray with its role and actions on the row.",
          },
          {
            lead: "Manage properties cards",
            body: "The manage-properties sheet puts each property in a card in a recessed tray.",
          },
          {
            lead: "One search row",
            body: "Property, type, picker and record lists use one search row: a magnifier, the query and the match count above a hairline.",
          },
          {
            lead: "New property under search",
            body: "The manage-properties sheet puts New property under the search row.",
          },
          {
            lead: "Focus rings",
            body: "Tab focus draws the accent ring around search fields and managed cards.",
          },
          {
            lead: "Managed list cards",
            body: "Types, properties, filter conditions, sort rules, links, revisions and trashed records use the same tray-and-card layout as columns.",
          },
          {
            lead: "Space index cards",
            body: "Each space is a card in a recessed tray under aligned column labels.",
          },
          {
            lead: "Overview list cards",
            body: "The overview's Types and Activity lists are cards in recessed trays.",
          },
          {
            lead: "Schedule row cards",
            body: "Each overdue, today and upcoming row is a card in a tray under its heading.",
          },
          {
            lead: "Schema editor cards",
            body: "The type and property editors put each section's fields in cards in a recessed tray.",
          },
          {
            lead: "Space settings cards",
            body: "The space's identity fields are cards in a recessed tray.",
          },
          {
            lead: "Settings bands",
            body: "The accent choices, attachment summary and delete controls are raised bands, not nested trays.",
          },
          {
            lead: "Inset tone",
            body: "The recessed trays are a little lighter in both schemes.",
          },
          {
            lead: "Overview action tray",
            body: "The overview's destination buttons share one recessed tray.",
          },
          {
            lead: "Overview action rows",
            body: "The last row of overview buttons fills the row instead of leaving empty slots.",
          },
          {
            lead: "Overview glass links",
            body: "The overview's page links are frosted glass buttons on their tray.",
          },
          {
            lead: "Formula width",
            body: "The expression editor spans the full card, and the insert tabs and examples use its width.",
          },
          {
            lead: "Account settings bands",
            body: "The account identity, profile theme and handedness controls are raised bands.",
          },
          {
            lead: "Type rail highlight",
            body: "A type's active rail row highlights across its edit pencil.",
          },
          {
            lead: "Calculated property chip",
            body: "A narrow sheet marks a calculated property with a kind glyph instead of a text prefix.",
          },
          {
            lead: "View sheet tab strip",
            body: "The view sheet's tabs fill the sheet width on a wide screen.",
          },
          {
            lead: "Space under view tabs",
            body: "The view sheet's scrolling panel starts below the tab strip instead of touching it.",
          },
          {
            lead: "Glass rail rows",
            body: "The rail's All spaces link, page links and type rows are frosted glass pills on their recessed trays.",
          },
          {
            lead: "View setting cards",
            body: "Each block of the view's General settings is a card instead of a ruled section.",
          },
          {
            lead: "Sort add band",
            body: "Add a sort sits on a raised band under the sorted rules.",
          },
          {
            lead: "Save view band",
            body: "Save this view's name and its actions sit on a raised band.",
          },
          {
            lead: "CSV bands",
            body: "Export and Import sit on separate raised bands, with the preview rows and problems in recessed trays.",
          },
          {
            lead: "Editor danger cards",
            body: "Delete type and Delete property sit in cards with an Ember edge, and their confirmation controls sit on a raised band.",
          },
          {
            lead: "Property tools card",
            body: "More tools in the property editor is a card whose relation and rename actions sit on raised bands.",
          },
          {
            lead: "Editor list trays",
            body: "The type editor's generated schedule properties and the view's tint rules are cards in recessed trays.",
          },
          {
            lead: "Record and account menu trays",
            body: "The record's action menu and the account menu put their items in a recessed tray.",
          },
          {
            lead: "Even inset trays",
            body: "Every recessed tray now follows the corner radius of the rows or buttons it holds, so its inset border stays the same width at the corners as along the edges.",
          },
          {
            lead: "Schedule state seal",
            body: "The record's schedule state is a pill tinted for overdue and due-today pressure.",
          },
          {
            lead: "Written day title",
            body: "A written daily note shows the same long date at the top as the day's unwritten card.",
          },
          {
            lead: "Invite form band",
            body: "The create-invite form sits on a raised band under the Invite people heading.",
          },
          {
            lead: "Full-width type rows",
            body: "A rail type row fills the same width as a page link, and its pencil sits inside the row as an inset button.",
          },
          {
            lead: "Quick capture bands",
            body: "Quick capture puts the icon, title and type on one raised band, required fields on a second and Other fields on a third, and its empty and error states use the same band.",
          },
          {
            lead: "Filter bands",
            body: "The filter panel puts its quick questions on a raised band and closes with a full-width Add condition action.",
          },
          {
            lead: "Emoji picker bands",
            body: "The emoji picker bands its search and custom-emoji footer, and each emoji group's heading is an inset strip.",
          },
          {
            lead: "Full-width day rail",
            body: "The day rail runs the full width under the title on both an unwritten day and a written note.",
          },
          {
            lead: "One day header",
            body: "An unwritten day and a written note now share the same header: the long date, the mono day and the full-width rail.",
          },
          {
            lead: "Glass space selector",
            body: "The rail's space selector uses the same frosted glass as its destination rows.",
          },
          {
            lead: "Rail row fit",
            body: "A long rail label no longer pushes its row past the tray's padding, so both sides keep the same space.",
          },
          {
            lead: "Palette bands",
            body: "The command palette puts its search and footer on raised bands and its results in a recessed tray.",
          },
          {
            lead: "Shortcut cards",
            body: "Keyboard shortcuts are cards in a recessed tray instead of rows split by rules.",
          },
        ],
      },
      {
        title: "Saved queries",
        intro: "One question read across several types.",
        items: [
          {
            lead: "Saved queries",
            body: "A saved query reads the records of one or more types under one filter and one order.",
          },
          {
            lead: "The Queries page",
            body: "The Queries page lists every saved query with the types it reads and how many conditions it keeps.",
          },
          {
            lead: "One query editor",
            body: "A query's name, types, conditions and order are edited in one sheet.",
          },
          {
            lead: "Query results",
            body: "A query's results show each record's title, the type it belongs to and when it last changed.",
          },
          {
            lead: "Type chips",
            body: "A type chip in a query result opens that type's page.",
          },
          {
            lead: "Queries in the palette",
            body: "The command palette opens a saved query by name.",
          },
          {
            lead: "Live query changes",
            body: "A query saved or deleted in another session updates the page without a reload.",
          },
        ],
      },
    ],
  },
  {
    version: "0.9.5",
    title: "A month at a glance",
    date: "2026-11-30",
    summary:
      "The Calendar page fits a whole month on screen, a new space opens in a sheet, and a phone's small targets, dock and saved-view strip are corrected. The space sheet uses the phone's full height, and a daily note keeps its work and its properties in separate bands.",
    sections: [
      {
        title: "Space sheet",
        intro: "The phone's space navigation fills the screen it has.",
        items: [
          {
            lead: "The full height",
            body: "The space sheet fills the phone between its safe insets, so the page links and types have room without a second trip.",
          },
          {
            lead: "A pinned footer",
            body: "Keyboard shortcuts keeps its place at the bottom; the list above it scrolls and the footer no longer adds the home-indicator inset twice.",
          },
          {
            lead: "Types scroll with the links",
            body: "The types section is part of the same scroll as the page links; the separate Types below jump strip is gone.",
          },
        ],
      },
      {
        title: "Daily notes",
        intro: "A day's work and its properties no longer share one band.",
        items: [
          {
            lead: "The day's work has its own band",
            body: "On a daily note, the outstanding scheduled rows sit in their own raised band above the property band.",
          },
          {
            lead: "A centered property heading",
            body: "A day with nothing outstanding renders only the property band, so its chevron heading keeps equal space above and below.",
          },
        ],
      },
      {
        title: "Properties panel",
        intro: "The phone's property band keeps one rhythm.",
        items: [
          {
            lead: "Even padding",
            body: "The band uses 12px above and below its heading, so the chevron is centered and the actions and fields follow at the same measure.",
          },
          {
            lead: "Even margins",
            body: "The raised property group keeps a 16px gap above and below it, so it no longer floats closer to the record details than to the body.",
          },
        ],
      },
      {
        title: "Calendars and the index",
        intro: "A month reads at a glance, and the space index keeps its create action out of the way.",
        items: [
          {
            lead: "The month fits",
            body: "On a laptop or tablet, the Calendar page sizes its six weeks to the screen, so the whole month is visible without scrolling.",
          },
          {
            lead: "New space in a sheet",
            body: "All spaces now offers New space in its header and opens the form over the page, instead of leaving the form open under the index.",
          },
          {
            lead: "One create action",
            body: "New type and New property are the same filled accent as every other page's create button.",
          },
          {
            lead: "The board says how it scrolls",
            body: "A phone prints one line under the board, matching the table's, that lanes scroll sideways and card actions sit behind the menu.",
          },
          {
            lead: "Gallery tiles lead with the title",
            body: "When a gallery's cover is a text or select property, the record's title comes first and the cover value reads as a caption beneath it.",
          },
        ],
      },
      {
        title: "Touch and reading",
        intro: "Small controls keep their target and their meaning.",
        items: [
          {
            lead: "The dock clears the edges",
            body: "On a phone held sideways, the floating dock now clears the notch and the rounded corners on both sides.",
          },
          {
            lead: "Readable counts",
            body: "The count beside a view tab no longer drops below the smallest text size.",
          },
          {
            lead: "Reorder keeps your place",
            body: "While the up and down controls rest after a move, the keyboard focus stays on the control instead of falling back to the page.",
          },
          {
            lead: "Even corners",
            body: "The record sheet and a daily note's card now use the same 22px corner as every other card.",
          },
          {
            lead: "Readable compact actions",
            body: "The primary action in a compact editor, such as Apply on a multi-select, is legible again instead of painting light text on the accent fill.",
          },
          {
            lead: "Full-size day targets",
            body: "On a normal phone, a calendar day number is a 44px target, so a day is easy to open with a thumb.",
          },
          {
            lead: "A feathered view strip",
            body: "On a phone, the saved-view strip fades its ends instead of cutting a tab mid-word, and it no longer shows a scrollbar.",
          },
          {
            lead: "Named for a screen reader",
            body: "The Schedule badge now says how many tasks are overdue, the space's loading line is announced as a status, and the rail is named as space navigation.",
          },
        ],
      },
    ],
  },
  {
    version: "0.9.4",
    title: "Types and properties",
    date: "2026-11-30",
    summary:
      "Types and properties get one named front door, and every quiet page opens with the Calendar and Schedule's header. The tab, bookmark and home-screen icon now carry the product's ledger mark.",
    sections: [
      {
        title: "The mark",
        intro: "The ledger cell is the product's mark at every size.",
        items: [
          {
            lead: "The ledger cell",
            body: "The browser tab, bookmark and home-screen icon now show a four-cell table with one cell in the accent.",
          },
          {
            lead: "Light and dark",
            body: "The icon switches between light and dark with the system.",
          },
        ],
      },
      {
        title: "One front door",
        intro: "Every create and edit action starts from the same named place.",
        items: [
          {
            lead: "One name",
            body: "The type and property library is called Types & properties in the rail, the breadcrumb and the browser title.",
          },
          {
            lead: "New type and New property anywhere",
            body: "New type and New property open a form with the name field focused, from the page header, the home page and quick capture.",
          },
          {
            lead: "The rail and the phone sheet",
            body: "The rail's Types header and the phone sheet's Types section offer New type.",
          },
          {
            lead: "The rail's pencil",
            body: "A pencil beside each rail type opens that type's editor; it shows on hover or focus and always on a touch screen.",
          },
          {
            lead: "Two keyboard stops",
            body: "A rail type row is one keyboard stop and its Edit pencil is the next.",
          },
          {
            lead: "The command palette",
            body: "The command palette offers New type and New property, each opening its form with the name focused.",
          },
          {
            lead: "Settings",
            body: "Space settings links to Types & properties beside the daily-note setting.",
          },
          {
            lead: "The tabs' keys",
            body: "The Types and Properties tabs move with the arrow keys, Home and End.",
          },
          {
            lead: "A phone label",
            body: "A phone cell says Types for the rail's Types & properties, so the name never truncates.",
          },
          {
            lead: "A viewer reads",
            body: "A viewer sees no New type, New property or edit pencil.",
          },
        ],
      },
      {
        title: "One header",
        intro: "The Calendar and Schedule's glass card becomes every quiet page's first card.",
        items: [
          {
            lead: "One glass card",
            body: "Overview, a journal day, Types & properties, Library, Members, Trash, Settings, All spaces and Changelog now share the Calendar and Schedule's glass header.",
          },
          {
            lead: "The page's name",
            body: "Every page header reads the same way: the page's name, its count, zone or role directly under it, then its chips and main action in one cluster at the title row's trailing edge.",
          },
          {
            lead: "The role",
            body: "The page header names a viewer's role only; an owner or editor sees no role label.",
          },
          {
            lead: "No explainer",
            body: "The header no longer carries a sentence explaining the page; only a page that has to explain a bad address keeps one.",
          },
          {
            lead: "One action cluster",
            body: "A page's range or shape switch sits left of its Filter and door, so the Calendar's Schedule button and the Schedule's Calendar button share the same right edge and one click toggles between them.",
          },
          {
            lead: "A phone's order",
            body: "On a phone a page's action comes before its chips; the chips split their row and the range switch or tabs take a full-width track.",
          },
          {
            lead: "The Overview's trail",
            body: "The Overview now carries a breadcrumb trail like every other space page.",
          },
          {
            lead: "The Overview's destinations",
            body: "The Overview's header lists every space destination, two per row on a phone and four on a desktop, with Capture closing the phone card.",
          },
          {
            lead: "The Overview's links",
            body: "The Overview's quick links follow the rail's order and hide Today or Calendar when the space has nothing dated.",
          },
          {
            lead: "Empty pages are cards",
            body: "An empty page states what is missing inside a card, never in a sentence on the bare ground.",
          },
          {
            lead: "The Schedule's empty buckets",
            body: "The Schedule's empty Today and Next days buckets keep their heading and a zero count in a card.",
          },
          {
            lead: "The other empty states",
            body: "The Schedule's later-due line, the Members page's space id, created date and type count, the Trash's empty state, the library's empty states and a calendar's empty week all sit in cards.",
          },
          {
            lead: "A journal day",
            body: "A journal day's header carries the day rail and the date.",
          },
        ],
      },
      {
        title: "Pages and controls",
        intro: "The type page, the library and the Overview settle into the same controls.",
        items: [
          {
            lead: "The type page",
            body: "A type page now wears the same header as every other page: Edit type and Properties sit just left of the create at the title row's trailing edge.",
          },
          {
            lead: "The type page's controls",
            body: "The type page's search, View settings and Filter sit in the same pill frames as the rest of the app, with the search at the leading edge.",
          },
          {
            lead: "The Library's controls",
            body: "The Library's kind switch, type filter, sort and name search sit inside the header card, each in the same pill frame and so the same height.",
          },
          {
            lead: "The sort pills",
            body: "On a phone the sort direction pills share one full-width frame and centre their words.",
          },
          {
            lead: "Types & properties' action",
            body: "Types & properties keeps one New type button at the title row's trailing edge, beside the tabs.",
          },
          {
            lead: "The Overview's type list",
            body: "The Overview's type list no longer marks a scheduled type with a Scheduled label.",
          },
        ],
      },
      {
        title: "The record and table",
        intro: "The record keeps its sheet; its bands and the ledger lose their dividing rules.",
        items: [
          {
            lead: "A record keeps its sheet",
            body: "A record keeps its own sheet.",
          },
          {
            lead: "A raised schedule",
            body: "A record's schedule sits in a raised band.",
          },
          {
            lead: "A raised properties band",
            body: "The Properties section is a raised band holding one container per property.",
          },
          {
            lead: "Folded on a phone",
            body: "On a phone, a record's properties sit above the body and stay folded to a chevron heading until opened.",
          },
          {
            lead: "Links and History",
            body: "Links and History sit in raised bands instead of being divided by rules.",
          },
          {
            lead: "One pill switch",
            body: "The Write and Preview switch now draws both segments as the same pill.",
          },
          {
            lead: "The inline editor's actions",
            body: "An inline property editor's action row separates by space instead of a rule.",
          },
          {
            lead: "The select-all box",
            body: "The table header's select-all checkbox is vertically centered like a record's checkbox.",
          },
          {
            lead: "A phone column",
            body: "On a phone, a table column widens to fit the longest word in its header, so a name never splits into a single letter.",
          },
        ],
      },
      {
        title: "Words and state",
        intro: "One action has one name, and an empty editor never stands without a way forward.",
        items: [
          {
            lead: "The property tab",
            body: "The property tab offers New property when nothing is selected.",
          },
          {
            lead: "One word for the list",
            body: "The type list counts properties, never props.",
          },
          {
            lead: "Manage properties",
            body: "A record's Manage link now says Manage properties.",
          },
          {
            lead: "One create verb",
            body: "A record, a table header and the Columns panel call their create action New property.",
          },
          {
            lead: "The create forms",
            body: "The create forms' submit buttons read Create type and Create property.",
          },
          {
            lead: "The first property",
            body: "The Properties tab opens the first property on a wide screen instead of a blank editor.",
          },
          {
            lead: "The way back",
            body: "On a phone, the way back from a type or property editor sits inside the editor's card, so the card no longer drops when it opens.",
          },
          {
            lead: "No results",
            body: "A search that finds nothing says No results match.",
          },
        ],
      },
    ],
  },
  {
    version: "0.9.3",
    title: "Daily notes",
    date: "2026-11-25",
    summary:
      "A daily note opens for any date in its journal, not only today. A date without a note shows the record's page with one Write this day's note button. The journal type's create button opens today's note. A Calendar shows the space's month or week with the notes and the work still due on each day. The type page leads with its name, the view card with its search, and the dated pages share one header.",
    sections: [
      {
        title: "Any day",
        intro: "A day of the journal opens by its date.",
        items: [
          {
            lead: "Open any day",
            body: "Any day opens from its date, not only today.",
          },
          {
            lead: "A day has an address",
            body: "Each day has its own URL.",
          },
          {
            lead: "A day's header",
            body: "The day rail sits in one glass header, as the Schedule's does, with the three steps as chips.",
          },
          {
            lead: "The month around a day",
            body: "The month above the day in the trail opens that month in the Calendar.",
          },
          {
            lead: "A day from the Search sheet",
            body: "Search lists today's, yesterday's and tomorrow's note, and a typed date opens that day.",
          },
          {
            lead: "A note keeps its day",
            body: "A daily note reached from Search, the space's Activity or the Calendar opens by its day.",
          },
          {
            lead: "Today in one click",
            body: "The Today item opens today's note.",
          },
          {
            lead: "Opening a day writes nothing",
            body: "Opening another day only reads it and creates no note.",
          },
        ],
      },
      {
        title: "Writing a day",
        intro: "Only today is written without a click.",
        items: [
          {
            lead: "One button writes a day",
            body: "A date without a note shows the record's page with one Write this day's note button.",
          },
          {
            lead: "The card is the note's page",
            body: "A date without a note draws the breadcrumbs, type band, title and body heading the note will have.",
          },
          {
            lead: "Today is written on opening",
            body: "Opening the journal writes today's note once, without asking.",
          },
          {
            lead: "The create button opens today",
            body: "The journal type's create button opens today's note instead of a blank form.",
          },
          {
            lead: "A viewer gets no write",
            body: "A viewer is told an editor can write the day, with no write control.",
          },
          {
            lead: "One note per day",
            body: "The write action is held until the day's read answers, so a second press cannot write a second note.",
          },
          {
            lead: "A refused day can retry",
            body: "A day whose note was not written offers Try again instead of a reload.",
          },
          {
            lead: "A day that cannot be read",
            body: "A day whose records fail to load states the error with Retry instead of reading for ever.",
          },
        ],
      },
      {
        title: "The day's work",
        intro: "A note lists the scheduled records still due that day.",
        items: [
          {
            lead: "Due today, or due that day",
            body: "The records still due are listed beside the note's properties with their type and due phrase, under Due today on today and Due that day on any other day.",
          },
          {
            lead: "The list stays after writing",
            body: "The list remains in the note's margin after the note is written.",
          },
          {
            lead: "No empty margin",
            body: "A day with nothing due uses the card's full width.",
          },
          {
            lead: "A date opens its day",
            body: "A scheduled record's due date, and a row on the Schedule, open that day's note.",
          },
        ],
      },
      {
        title: "Keys",
        intro: "Three keys step through the journal while no field has focus.",
        items: [
          {
            lead: "Previous and next day",
            body: "`[` and `]` open the previous and next day.",
          },
          {
            lead: "Today",
            body: "`T` opens today's note.",
          },
          {
            lead: "The shortcut sheet",
            body: "`?` lists the three keys under Journal while a daily note is open.",
          },
          {
            lead: "Today stays marked",
            body: "The space navigation marks Today while a day of the journal is open.",
          },
        ],
      },
      {
        title: "Calendar",
        intro: "One page shows the space's month or week.",
        items: [
          {
            lead: "Month and week",
            body: "The Calendar shows the month or the week.",
          },
          {
            lead: "The last shape",
            body: "The Calendar reopens in the shape last chosen.",
          },
          {
            lead: "Written days",
            body: "A day with a note shows a Note chip with the note's icon in the month.",
          },
          {
            lead: "Due counts",
            body: "A day shows how many of its scheduled records are still due.",
          },
          {
            lead: "Today is marked",
            body: "Today's day carries a ring, and the word Today from a tablet up, so the month never relies on colour alone.",
          },
          {
            lead: "The day's panel",
            body: "Opening a day lists its note and its outstanding records.",
          },
          {
            lead: "Write from the calendar",
            body: "An editor can write a missing day's note from the day's panel.",
          },
          {
            lead: "Complete and snooze",
            body: "An editor can complete or snooze a due record from the day's panel.",
          },
          {
            lead: "The month's count",
            body: "The month states how many of its days are written.",
          },
          {
            lead: "The week's count",
            body: "The week states how many of its seven days are written.",
          },
          {
            lead: "The run",
            body: "The current month states the run of consecutive written days.",
          },
          {
            lead: "Reading states",
            body: "A failed read states the server's sentence with Retry, and the week says it is reading rather than showing an empty guess.",
          },
          {
            lead: "A day in the panel is an address",
            body: "The day panel's date and a week column's number open the day.",
          },
          {
            lead: "One week address",
            body: "A week link settles on its Monday, so one week has one address.",
          },
          {
            lead: "One header",
            body: "The Calendar's title, controls and count sit in one glass card, and its filter and the Schedule door hold the right edge, as the Schedule's hold the same edge.",
          },
          {
            lead: "The week's note is a row",
            body: "In the week, a written day's note is a bordered row with its icon and a chevron, and an empty day offers a dashed Write this day's note row.",
          },
          {
            lead: "The Schedule door",
            body: "The Calendar opens the Schedule, and the Schedule opens the Calendar.",
          },
          {
            lead: "Renamed notes leave the grid",
            body: "A note renamed out of the date convention is not drawn.",
          },
          {
            lead: "The empty month",
            body: "An empty month says a note belongs to the calendar only while its title is the day it records.",
          },
          {
            lead: "The Schedule shows a list",
            body: "The Schedule lists records in Overdue, Today and upcoming sections, with no calendar.",
          },
          {
            lead: "Old addresses",
            body: "A link to the former journal month or the Schedule's calendar opens the Calendar.",
          },
        ],
      },
      {
        title: "Calmer surfaces",
        intro: "The type page, the view card and the dated pages settle into one layout.",
        items: [
          {
            lead: "The type's page",
            body: "The type's name leads, with Edit type and Properties as equal halves beneath it.",
          },
          {
            lead: "The view's card",
            body: "The search leads, with View settings and Filter as equal halves under it.",
          },
          {
            lead: "A day on a phone",
            body: "A day in the Calendar opens as a sheet with its note and the work still due that day.",
          },
          {
            lead: "Keep your place",
            body: "Switching between the Schedule and the Calendar keeps the page's position.",
          },
          {
            lead: "No jump to today",
            body: "Opening a Calendar leaves the page where it is.",
          },
          {
            lead: "The day's work reads once",
            body: "The work due on a day sits under one heading with its count, in the day page, the record, the month's list and the week.",
          },
          {
            lead: "Complete from the day",
            body: "A record due on a day is completed from the day page and from the record's own margin.",
          },
          {
            lead: "Snooze from the day",
            body: "A record due on a day is snoozed from the same two places.",
          },
          {
            lead: "A single record",
            body: "A type with one record says one record.",
          },
        ],
      },
      {
        title: "Navigation",
        intro: "The rail's links can be reordered.",
        items: [
          {
            lead: "Reorder the rail",
            body: "The Reorder control adds an up and a down control to every rail link.",
          },
          {
            lead: "A move holds the arrows",
            body: "After a move, both arrows pause for a moment so a second press cannot undo it.",
          },
          {
            lead: "Finish reordering",
            body: "Done ends reordering.",
          },
          {
            lead: "Each move is saved",
            body: "A moved link stays where it was put for that account in that space.",
          },
          {
            lead: "Hidden links keep their slot",
            body: "A link the space does not show keeps its place for when it returns.",
          },
          {
            lead: "An update keeps the order",
            body: "A link added by a later update takes its default place rather than the end of the rail.",
          },
        ],
      },
    ],
    details: [
      "The Schedule and the Calendar place their controls the same way on a phone: the range or the shape takes one line, and the filter and the other page's link share the next.",
      "A week's day keeps its note and its due work as two separate blocks, so a day's tasks no longer sit loose between one day and the next.",
      "A week shows two days per row on a tablet and seven columns only on a wide screen, so a title and a button are no longer squeezed.",
      "A stacked week day keeps the full sentence on its write action.",
      "A day's write action fills the note chip's width in both calendar shapes.",
      "A day with no note yet draws an empty writing panel inside the day's page.",
      "The month's day list frames a day's due records as one group, the same way a week's day does.",
      "Save view and Reset appear in a change bar that names the query's state, so the two doors keep their equal halves.",
      "A left-handed phone puts the door at the thumb edge.",
    ],
  },
  {
    version: "0.9.2",
    title: "Accent themes",
    date: "2026-11-23",
    summary:
      "The neutral palette takes its hue from the space accent, in both light and dark. Account settings can store a profile theme and apply it inside spaces; without one, the Spaces list uses the accent of the last space opened.",
    sections: [
      {
        title: "Accent-tinted palette",
        intro:
          "The ground, cards, lines, text and glass use the space accent's hue instead of fixed green values.",
        items: [
          {
            lead: "Neutral hue",
            body: "Every neutral colour role uses the accent's hue instead of a fixed green.",
          },
          {
            lead: "Default colours",
            body: "Lichen keeps its previous colours, so a space that never changed its accent looks the same.",
          },
          {
            lead: "Glass",
            body: "Headers, rails, sheets and the phone dock use a higher chroma at the accent's hue.",
          },
          {
            lead: "Contrast",
            body: "Lightness values are unchanged, so the contrast ratios are the same for every accent.",
          },
          {
            lead: "Neutral surfaces",
            body: "The image viewer and the menus over a picture keep a grey background.",
          },
          {
            lead: "Browser colour",
            body: "The browser theme colour follows the accent in both schemes.",
          },
        ],
      },
      {
        title: "Accent picker",
        intro: "The picker in space settings shows the result each accent sets.",
        items: [
          {
            lead: "Preview",
            body: "Each option draws the ground, glass strip and accent chip it sets.",
          },
          {
            lead: "Setting label",
            body: "The appearance section states that the choice sets the accent and the glass tint.",
          },
        ],
      },
      {
        title: "Profile theme",
        intro:
          "An account can store one accent for the pages outside a space and optionally apply it inside spaces.",
        items: [
          {
            lead: "Stored accent",
            body: "Account settings store one of the six accents; the account page, the Spaces list and the changelog use it.",
          },
          {
            lead: "Instant paint",
            body: "The page switches to the new accent before the write returns.",
          },
          {
            lead: "Refused write",
            body: "A refused write restores the previous accent and shows the server's message.",
          },
          {
            lead: "Space override",
            body: "A switch applies the profile accent inside a space, on your screens only.",
          },
          {
            lead: "No profile accent",
            body: "The Spaces list uses the accent of the most recently opened space.",
          },
          {
            lead: "Other members",
            body: "The profile accent changes only your screens; the space keeps its shared accent.",
          },
        ],
      },
    ],
  },
  {
    version: "0.9.1",
    title: "Property depth",
    date: "2026-11-22",
    summary:
      "Properties can validate values, types can set starting values and require fields, and member columns name people in the space. Relations and rollups gain filters, formulas gain text and date functions, and a space can name a daily-note type.",
    sections: [
      {
        title: "Value rules",
        intro:
          "A property can define bounds, a pattern and uniqueness; every write path checks them.",
        items: [
          {
            lead: "Column validation",
            body: "A number or date property can carry a lowest and highest value, a text, URL or email property can require a pattern, and a single-value column can hold each value only once.",
          },
          {
            lead: "Refusal messages",
            body: "A value outside the rules is refused in the cell and on the record with the sentence that says what was expected.",
          },
          {
            lead: "Refused cells stay editable",
            body: "A cell that refuses a value keeps the editor open, so a correction commits in place instead of a reload.",
          },
          {
            lead: "Refusals do not move the layout",
            body: "A refused write shows its sentence in a toast, so a table row, a record or a panel keeps its shape while the control waits for the correction.",
          },
          {
            lead: "Duplicate detection",
            body: "Writing a value another record already holds is refused, and the message names the record that has it.",
          },
          {
            lead: "CSV validation",
            body: "A CSV file is refused row by row when a value breaks a rule or repeats one already in the file.",
          },
        ],
      },
      {
        title: "New-record defaults",
        intro:
          "A type can set the starting value for each property and mark a property required.",
        items: [
          {
            lead: "Starting values",
            body: "A type can name the value each new record begins with, so a price opens at 0 and a room at the one you always use.",
          },
          {
            lead: "Required properties",
            body: "Required is a switch on each property of a type, so capture asks for what a record cannot go without.",
          },
          {
            lead: "One property sheet",
            body: "The same sheet edits a property wherever it is opened from, so the definition, Required and the starting value sit together.",
          },
          {
            lead: "Property sheet grouping",
            body: "Each group carries one sentence and the header names the property and its key; renaming the key or turning the column into a relation waits under one tools disclosure.",
          },
          {
            lead: "Member columns",
            body: "A member column names someone in the space, so a record can say who owns it without a second type for people.",
          },
          {
            lead: "Member display names",
            body: "The table, the record and an export show the person's name while the id stays what the column stores and filters by.",
          },
          {
            lead: "Member filters",
            body: "A condition on a member column chooses someone by name and compares the id the column stores.",
          },
          {
            lead: "Departed members",
            body: "A member whose account left the space stays on the record untouched, so no edit rewrites who it was.",
          },
          {
            lead: "Health check for departed members",
            body: "The space's health read lists the records that still point at someone who is no longer a member.",
          },
        ],
      },
      {
        title: "Type page labels",
        intro:
          "The type page names its identity card and its view card, and keeps control labels on a phone.",
        items: [
          {
            lead: "Named type cards",
            body: "The type card carries the identity and the type's actions behind one label; the view card carries the view tools, the search and the saved views behind another.",
          },
          {
            lead: "View sheet opens on General",
            body: "The view sheet's strip leads with General, then Columns, Sort, Save as view and Data, and the sheet opens where the strip starts.",
          },
          {
            lead: "Phone control labels",
            body: "Edit type, Properties, View settings and Filter print their labels at every width instead of shrinking to an icon, and the search is a field rather than a button that reveals one.",
          },
          {
            lead: "Type actions wrap on a long name",
            body: "A long type name moves the create button to its own line instead of shortening the name or pushing the edit and properties actions off the card.",
          },
          {
            lead: "Property sheet sections",
            body: "Definition, On this type, Display, Value rules and Relation group the controls, so the setting a reader wants is found by name rather than by scrolling.",
          },
          {
            lead: "Edit type opens over the table",
            body: "The type page edits its own type in a sheet instead of leaving for the schema page, and the sheet is the same form the schema page shows, with the type's name and file at its top.",
          },
          {
            lead: "Type form sections",
            body: "Definition, Scheduling and Scheduling words group the type's controls the way the property sheet already does, and the generated schedule keys stay listed read only beneath the names they display.",
          },
        ],
      },
      {
        title: "Rollup and relation filters",
        intro:
          "A rollup can filter the records it aggregates, and a relation can filter the records its picker offers.",
        items: [
          {
            lead: "Rollup filters",
            body: "A rollup takes a filter over the records its relation points at, so a sum, count or list leaves out the ones that do not belong.",
          },
          {
            lead: "Relation filters",
            body: "A relation can carry its own filter, so its picker offers the matching records and a value written anywhere else is refused with the reason.",
          },
          {
            lead: "One-to-one relations",
            body: "A one-to-one relation refuses a second record that links the same record, and the refusal names the first.",
          },
          {
            lead: "Count formatting",
            body: "A summary that counts records offers only alignment, because a tally is never money; a sum, a minimum or a maximum keeps the number formatting.",
          },
          {
            lead: "Stale column settings are cleared",
            body: "A width or summary left behind for a column that is gone is cleared the next time the type is saved, instead of refusing the save.",
          },
        ],
      },
      {
        title: "Formulas and the daily note",
        intro:
          "Formulas gain text and date functions, and a space can name the type used for its daily note.",
        items: [
          {
            lead: "coalesce",
            body: "coalesce takes the first value that is not empty, so a room column can read \"unassigned\" without a second column.",
          },
          {
            lead: "contains and replace",
            body: "contains tests for a word and replace swaps every match for another, both over the text a column stores.",
          },
          {
            lead: "date_add and format_date",
            body: "date_add shifts a date by whole days, and format_date writes it with YYYY, MM and DD, so a due date can read 15/11/2026.",
          },
          {
            lead: "Formula insert list",
            body: "The list under an expression opens on Fields — the columns this record can read — folds the language into Logic, Numbers, Text, Dates and Values & operators, keeps three worked examples beneath the tabs, and shows completions only once a name is under way.",
          },
          {
            lead: "Daily note type",
            body: "A space can name the type its daily note belongs to; Today opens the record titled with the day, and creates it once for an editor.",
          },
          {
            lead: "Daily note timezone",
            body: "The daily note's title is the current date in the space's timezone, so a reader in another zone still opens the same note.",
          },
        ],
      },
      {
        title: "Type page on a phone",
        intro:
          "The two cards above a type's ledger keep their controls at phone width.",
        items: [
          {
            lead: "Phone create button",
            body: "Edit type and Properties move up beside the card's TYPE folio, so New chore or New plant log takes a full-width line of its own and is cut only when the name outruns that entire line — never squeezed to a few letters by the buttons beside it. The whole name stays in the button's tooltip.",
          },
          {
            lead: "Phone saved views",
            body: "Reorder, the view selector and New view sit together in the middle of the card instead of pinning the two circles to opposite edges, so adding a view is one tap beside the views it adds to.",
          },
        ],
      },
    ],
  },
  {
    version: "0.9.0",
    title: "Number formatting",
    date: "2026-11-13",
    summary:
      "Number properties can set currency, decimals, separators and alignment. Table views can turn the summary band off, blank individual cells and choose each column's measure. The view sheet is one View button at every width and follows handedness.",
    sections: [
      {
        title: "Number format",
        intro:
          "A number property can set its currency, decimals and separators.",
        items: [
          {
            lead: "Currency and decimals",
            body: "A number property can carry a currency and a fixed number of decimals, so the cell and its total say $1,204.00 instead of 1204.",
          },
          {
            lead: "Grouping",
            body: "Grouping is on by default and can be switched off for years, codes and other numbers that read better unbroken.",
          },
        ],
      },
      {
        title: "Alignment",
        intro:
          "Columns align by format, and a text column can pin to the left edge.",
        items: [
          {
            lead: "Numbers align right",
            body: "Every number column now sits against its digits' right edge, a visible change to every table you already have.",
          },
          {
            lead: "Text columns can pin left",
            body: "A text column whose codes read better at the left edge can keep that edge instead of following its format.",
          },
        ],
      },
      {
        title: "Summary band",
        intro:
          "The summary band is a view setting: it can be hidden, and individual cells can be blanked.",
        items: [
          {
            lead: "Hide the summary band",
            body: "A table view can drop the band entirely when its last columns are notes rather than measures.",
          },
          {
            lead: "Blank one summary cell",
            body: "The band's own list removes one column's cell while its neighbours keep their totals.",
          },
          {
            lead: "Per-column summary measure",
            body: "A number can show its sum, average, lowest or highest, a date its earliest or latest, and a text column its distinct or filled count.",
          },
          {
            lead: "Display settings stay in the property form",
            body: "A property's display sits under its format, and View settings carries the band's switch beside a checklist of the columns it summarises.",
          },
        ],
      },
      {
        title: "View sheet",
        intro:
          "View settings are one sheet, opened from the View button at every width.",
        items: [
          {
            lead: "One View sheet",
            body: "Columns, Sort, Settings, Save as view and Data are tabs in one sheet, so no setting is buried behind a kebab.",
          },
          {
            lead: "View sheet headings",
            body: "Its header names the view, its kind and its counts; each tab opens with a heading and one sentence of purpose; and a footer says changes save as you go, so nothing looks like it is waiting for a Save button.",
          },
          {
            lead: "Phone view-sheet tabs",
            body: "The tab strip is one scrolling row that feathers its end instead of wrapping into a ragged second line, and the rest of the sheet reads top to bottom without sideways scrolling.",
          },
          {
            lead: "Long column names wrap",
            body: "A long property name wraps instead of trailing off, and a calculated column keeps the kind's glyph on a phone with the full spelling as its tooltip.",
          },
          {
            lead: "CSV file field",
            body: "Importing is a button and the chosen file's name rather than the browser's own file control, and a clear control resets it so the same file can be chosen twice.",
          },
        ],
      },
      {
        title: "Handedness",
        intro:
          "The view sheet's rows, actions and tabs follow the hand selected on the phone.",
        items: [
          {
            lead: "View tabs scroll on touch",
            body: "A sheet no longer cancels every touch that is not a vertical scroll, so a finger can pan the tab strip sideways and a tap still selects the tab it lands on — the last tabs are reachable again.",
          },
          {
            lead: "Left-handed column rows",
            body: "A left hand moves a row's actions to the thumb edge without reversing the column's name and format pill.",
          },
          {
            lead: "Left-handed view actions",
            body: "Rename, Make default, Save as view and Import sit on the chosen edge instead of the far side.",
          },
          {
            lead: "Selected view scrolls into view",
            body: "Selecting a view scrolls its tab into the strip on a phone, so the active view is never off-screen.",
          },
        ],
      },
      {
        title: "Control labels",
        intro:
          "Controls name their scope, and actions that cannot apply are not shown.",
        items: [
          {
            lead: "Display vs summary scope",
            body: "A number's currency and decimals are property-level and read in every view; the summary measure is the view's. The property editor and the summary band now say so.",
          },
          {
            lead: "Fixed summary labels",
            body: "The title reads Row count and a relation or recurrence reads Filled count instead of a dash.",
          },
          {
            lead: "Cover sources",
            body: "The cover picker offers only the formats a tile can draw, and the copy says a select property tints the tile.",
          },
          {
            lead: "View options icon",
            body: "The toolbar's view options use a sliders glyph on every kind, and a calendar opens its own details.",
          },
          {
            lead: "Edit a column in the view",
            body: "A column's Edit property opens the shared property editor over the view instead of sending you to the schema page, so a rename or an option colour lands without losing the table.",
          },
          {
            lead: "Generated columns edit the schedule",
            body: "Next watering, Water every and Last watered have no property to open, so their column menu now reads Edit schedule and lands on the type's scheduling block instead of an empty property editor.",
          },
        ],
      },
    ],
  },
  {
    version: "0.8.1",
    title: "Grid interaction",
    date: "2026-11-11",
    summary:
      "The type table supports Tab and Shift+Tab between cells, Shift+arrow range selection, TSV and markdown copy, and a summary band over the displayed rows.",
    sections: [
      {
        title: "Move and select",
        intro:
          "The table is a grid with a visible active cell and a rectangular selection.",
        items: [
          {
            lead: "Tab moves between cells",
            body: "Tab steps to the next cell and wraps to the next row; Shift+Tab reverses, and either key leaves the table at the end.",
          },
          {
            lead: "Shift+arrow selects a range",
            body: "The bar above the table names its size, and Escape clears it without losing the cell you were on.",
          },
          {
            lead: "Active cell ring",
            body: "Once the table has focus, the next keystroke has a visible target in both schemes.",
          },
          {
            lead: "Arrow keys scroll the cell into view",
            body: "Walking a wide table scrolls each cell clear of the pinned title column and the action rail instead of leaving it underneath them.",
          },
          {
            lead: "O opens the active record",
            body: "The keyboard no longer has to walk to the row's action rail.",
          },
          {
            lead: "Closing a cell editor returns focus to its cell",
            body: "A select, multi-select or recurrence editor no longer strands focus on the toolbar control touched before it.",
          },
          {
            lead: "Floating editor below its cell",
            body: "It no longer covers the value being edited and follows the cell as the table scrolls.",
          },
          {
            lead: "Selection bar leaves the last row visible",
            body: "Selecting rows leaves a clear strip for the floating selection bar, so the table's final row is never hidden behind it.",
          },
        ],
      },
      {
        title: "Copy",
        intro:
          "A selected range copies as tab-separated text or as a markdown table.",
        items: [
          {
            lead: "Copy a range as TSV",
            body: "Ctrl+C or ⌘C copies the marked rectangle as tab-separated text that pastes into any spreadsheet or notes app.",
          },
          {
            lead: "Copy the active cell",
            body: "With no rectangle marked, the same keys copy just the cell under the cursor.",
          },
          {
            lead: "Copy a range as a markdown table",
            body: "The selection bar's second action produces a table ready for a record's body or a message.",
          },
          {
            lead: "Copy confirmation and refusal",
            body: "A toast reports the copied cell count or the markdown table, and a refused clipboard keeps the selection.",
          },
        ],
      },
      {
        title: "Summary band",
        intro:
          "The table totals the displayed rows without an export.",
        items: [
          {
            lead: "Summary band over displayed rows",
            body: "Numbers carry a sum and an average, dates their earliest and latest day, checkboxes how many are checked, and text how many distinct values it holds.",
          },
          {
            lead: "Compact and full summary labels",
            body: "The compact form fits a narrow footer, and the cell's tooltip and screen-reader name spell out how many rows are filled and the full range.",
          },
          {
            lead: "Summary scope line",
            body: "It says whether the totals cover every record or only the rows on screen.",
          },
        ],
      },
      {
        title: "Header layout",
        intro:
          "A narrow column keeps its name and format on one line.",
        items: [
          {
            lead: "Wrapped header names",
            body: "A narrow column's name wraps onto up to three lines, and the full name stays on hover.",
          },
          {
            lead: "Aligned header labels",
            body: "A wrapped name never pulls its label or its sort arrow out of line with its neighbours.",
          },
          {
            lead: "Format on the header's bottom edge",
            body: "Every property type reads at one height, and the Title column names Text with them.",
          },
          {
            lead: "Format falls back to an icon",
            body: "The icon keeps the spelling in its tooltip, and a phone keeps the type's glyph beside every name.",
          },
          {
            lead: "Promote action only for eligible formats",
            body: "The column menu no longer lists the action for a format that cannot become a type.",
          },
        ],
      },
    ],
  },
  {
    version: "0.8.0",
    title: "Calculated columns",
    date: "2026-11-11",
    summary:
      "A property can hold a value the app derives: a formula over the record's own fields, or a rollup over the records it links to. Calculated values are read-only and never written to the space's files.",
    sections: [
      {
        title: "Write a formula or a rollup",
        intro:
          "Calculated properties are created and edited in the forms that already handle properties.",
        items: [
          {
            lead: "Stored, Formula or Rollup in the property forms",
            body: "The schema page and the table's Add property sheet offer all three, and the result type is chosen beside the kind.",
          },
          {
            lead: "A formula's fields and functions are listed",
            body: "Formula help lists every field the type can read with its format and every function with its signature; both insert at the caret, and Tab takes the first suggestion.",
          },
          {
            lead: "A rollup offers only the targets its aggregate can read",
            body: "The target list is the linked type's own fields, narrowed to the formats the aggregate accepts, so Sum never lists a text column.",
          },
          {
            lead: "A definition can be edited but not re-kinded",
            body: "The expression or the rollup fields stay editable from the schema editor; Formula and Rollup cannot be swapped once the property exists.",
          },
          {
            lead: "A refused definition keeps its fields",
            body: "The server's sentence appears beside the field it names, the definition stays editable, and a property that could not join the type can be removed from the dialog.",
          },
        ],
      },
      {
        title: "One read-only value on every surface",
        intro:
          "A derived value reads the same in the table, the record and the schema.",
        items: [
          {
            lead: "A calculated field never offers an input",
            body: "Cells, record fields and bulk edits exclude it, and a stored value on a calculated key is refused on write and dropped on read.",
          },
          {
            lead: "The kind and result travel with the name",
            body: "Chips read Formula · Number or Rollup · List, the ledger's format line carries the same words, and a phone keeps a small glyph.",
          },
          {
            lead: "The definition travels with the value",
            body: "A record field and a cell tooltip caption the value with the expression or the rollup it came from.",
          },
          {
            lead: "A list result is joined display text",
            body: "A rollup list holds the labels a cell already shows (Monstera, Fern) and filters by contains, not_contains, is_empty and is_not_empty.",
          },
          {
            lead: "Filter, sort and CSV read calculated columns",
            body: "A calculated column filters and sorts like a stored one, CSV export carries its values, and an import cell on a calculated column is refused unless it is empty.",
          },
        ],
      },
      {
        title: "References and compatibility",
        intro:
          "A calculation names other properties, so those names are guarded.",
        items: [
          {
            lead: "Renaming a property rewrites what references it",
            body: "A key rename rewrites every formula that reads it and every rollup that names it as a relation or a target property, in one write.",
          },
          {
            lead: "A referenced property cannot be deleted",
            body: "The refusal names each holding calculation, and force does not override it.",
          },
          {
            lead: "The space upgrades to schema 7 on its first save",
            body: "Calculated values are not files: they are absent from the markdown, the history snapshots, the search index and a CSV import, and a backup of the space carries only what is stored.",
          },
        ],
      },
    ],
  },
  {
    version: "0.7.1",
    title: "Workspace UX",
    date: "2026-11-10",
    summary:
      "Properties can now be added and edited from the records they belong to, filtering and sorting happen over the table, and a text, select or multi-select column can be converted into a relation to a new type.",
    sections: [
      {
        title: "Add, edit and find properties",
        intro:
          "Adding or changing a field used to mean leaving the record for the schema page.",
        items: [
          {
            lead: "Add and manage fields from a record",
            body: "The Properties header adds or manages fields in place; a new field appears empty and saves with the record.",
          },
          {
            lead: "A new field can create its type",
            body: "The add sheet runs type → property → member → view, and Retry resumes at the failed stage without duplicating anything.",
          },
          {
            lead: "Searchable property picker",
            body: "Filter, sort, columns, add, manage and the command palette search by name or key; a record's field list searches too.",
          },
          {
            lead: "The schema page is two tabs",
            body: "Types and Properties have their own search and editor; a phone opens one with a Back control, and both live in the URL.",
          },
        ],
      },
      {
        title: "Filter, sort and choose columns",
        intro:
          "The filter pushed the ledger down and kept its state inside the panel.",
        items: [
          {
            lead: "Filter, Sort and Columns open over the table",
            body: "Glass popovers on a wide screen, one View sheet on a phone, and the ledger never moves.",
          },
          {
            lead: "Filter chips show the active query",
            body: "Each complete condition is a removable chip under the toolbar; drafts stay in the panel and never reach the query.",
          },
          {
            lead: "Schedule quick filters",
            body: "Overdue, Due today, Next 7 days and No due date are one tap, stored as ordinary due-date conditions.",
          },
          {
            lead: "Searchable date, select and relation values",
            body: "Dates offer presets, select and relation values search, and recurrence keeps its editor.",
          },
        ],
      },
      {
        title: "Convert a column into a relation",
        intro:
          "Turning a column of names into a type meant creating the type, its records and every link by hand.",
        items: [
          {
            lead: "Preview values, records, views and dropped filters",
            body: "The plan names every value, record, view change and dropped filter; a CSV backup downloads first, and blockers disable Create.",
          },
          {
            lead: "Three resumable stages: targets, links, finish",
            body: "Retry resumes the failed stage, and reopening the wizard continues the same run instead of starting a second type.",
          },
          {
            lead: "The column keeps its key and history",
            body: "The relation lands on the original key and every old value stays in history; a shared property is refused with the reason.",
          },
        ],
      },
      {
        title: "Phone toolbar and View sheet",
        intro:
          "Five toolbar squares competed for one row, and their panels moved the ledger.",
        items: [
          {
            lead: "Three toolbar controls, one View sheet",
            body: "Search, Filter and View remain; Sort, Columns, settings, save and data open inside the View sheet with their counts.",
          },
          {
            lead: "Sort direction and column positions at the thumb edge",
            body: "Direction is one segment at the edge; empty placement and column slots are row menus.",
          },
          {
            lead: "44 px targets and 16 px search fields",
            body: "Footers clear the keyboard and safe area, close returns focus, and empty lists say why.",
          },
        ],
      },
    ],
  },
  {
    version: "0.7.0",
    title: "Attachments UX",
    highlights: [
      "A record holds a set of files and photos in one field, not one at a time.",
      "Photos in a set read as a grid of thumbnails, and any of them opens full size.",
      "A photo set's actions follow the hand that holds the phone.",
      "Each photo's action menu sets it as the record's cover or removes it.",
      "A gallery tile can take its picture from a photo set.",
      "A set of photos opens as one overlay you can step through with the arrow keys.",
      "Photos pasted or dropped into a body upload into the space and render in the record.",
      "A Library lists every file and photo, with the records that use each one.",
    ],
    details: [
      "Files and photos append in the order you add them.",
      "Paste a photo from the clipboard straight into a set.",
      "A refused upload leaves the set as it was and offers Retry.",
      "Removing a file asks first, so a stray tap never drops it.",
      "A table cell shows how many files a set holds and saves the whole set with Done.",
      "The overlay wraps at either end and counts the picture you are on.",
      "A body image opens at full size, and its bytes survive collecting unused files.",
      "The body toolbar's image button and the `/image` command pick a photo from the file browser.",
      "Filter the Library by photos, files, type or name; sort by recent, name or size.",
      "Narrow a type by its own properties, such as a room, a tag or a related plant.",
      "Space settings show what the attachments weigh and collect the bytes no record names.",
      "On a phone, every action row, sheet close and card menu follows the hand you set; desktop keeps one layout.",
      "A gallery tile's menu offers Duplicate and Move to trash, not a second Open.",
      "Keyboard shortcuts no longer take a slot in the phone header; the space sheet holds them.",
    ],
  },
  {
    version: "0.6.0",
    title: "Files and images",
    highlights: [
      "A space keeps images and files beside its records, inside the space's own storage.",
      "A cover frames itself: choose the part of the image the 16:9 hero should keep.",
      "Gallery tiles show a record's image cover, and any image opens at full size.",
      "A tile loads a smaller copy of an image, made once and kept beside the original.",
    ],
    details: [
      "Bytes are named by their content, so the same upload twice is one stored file.",
      "An upload is capped at 10 MiB, and its type comes from the bytes rather than the name.",
      "Thumbnails are derived at 256 or 512 px on first view and cached beside the originals.",
      "A backup of the space carries the files with it.",
      "A record can carry a cover and hold a file or an image beside its other values.",
      "A file field chooses or drops a file, shows its name and a preview, and replaces or removes it.",
      "A refused upload keeps the value it had and offers Retry.",
      "The cover's framing is stored with the record, so every member sees the same crop.",
      "The lightbox closes with Escape and returns focus to the image that opened it.",
      "A gallery tile's actions are a clear pane of blurred cover, so the picture shows through them.",
      "An action that sits on a card is frosted glass carrying a trace of the space's colour.",
      "A tile's complete and menu icons read on any cover, light or dark.",
      "A tile's action and menu light up in the space's own colour under the pointer.",
      "A tile's action menu keeps the picture visible behind it and stays readable over one.",
      "A reference whose bytes are missing is reported by the space's health read and never blocks the record.",
      "Purging a record takes every file that only it named, and an owner can collect the rest on demand.",
      "A file another record names, live or in the trash, stays until the last of those records is gone.",
      "A file or image column carries its path through a CSV file, and a row naming bytes the space does not hold is refused by row.",
      "A space written by an older version opens and upgrades itself on its first save.",
    ],
  },
  {
    version: "0.5.3",
    title: "Stability pass",
    highlights: [
      "The space map's names no longer sit on a record's mark or on another name.",
      "A type page's name reads once; its key appears only when it differs from the name.",
      "A finger hits what it aims for: every control on the record graph, watering calendar, trash, backlinks and schema is at least 44 px.",
      "The desktop rail folds to a 72 px strip of icons.",
      "The fold is remembered per reader and space.",
      "A room, tag, link or repeat cell opens one floating editor instead of stretching the row it sits in.",
      "Every failed read states the server's reason and offers Retry.",
      "A clear schedule period is one sentence rather than three cards counting zero.",
      "A saved view is a real tab that controls a named panel.",
      "The shortcut list is reachable from the header on any touch screen.",
      "The record's title and repeat fields show a focus ring when reached from the keyboard.",
    ],
    details: [
      "Names on the map are placed against node marks as well as other names.",
      "A name that must shorten ends on a word boundary.",
      "The titles toggle is kept per reader and per space; hiding titles on a phone draws every record.",
      "An iconless type shows its first letter instead of one shared box.",
      "A ledger's header is one tone across every column.",
      "A ledger's column label reads in ink rather than the space accent; its sort arrow carries the accent.",
      "A saved view's DEFAULT tag clears 4.5:1 on the selected tab.",
      "A page ends on one footer rule: the space's colophon, its Settings link and the version share it.",
      "A space's icon reads as its mark at 72px beside the display title.",
      "The repeat editor fits its panel without sideways scrolling.",
      "The space sheet carries the shortcut list in its footer.",
      "Escape closes an open editor before it leaves a record.",
      "An Escape that would drop a draft is caught by the unsaved-changes guard.",
      "Columns, sort and filter share one full-width glass tool surface under the table chrome.",
      "A column's position is one pill with its number and move arrows.",
      "View settings and the CSV panel open a floating glass dialog instead of an inline band.",
      "A sheet's glass and the blurred page behind it arrive with the panel instead of a beat after it.",
      "Known limitation: a refused view reorder is not announced; the strip keeps the order the server returned.",
      "Known limitation: a refused move-to-trash from a record is not announced; the record stays where it was.",
    ],
  },
  {
    version: "0.5.2",
    title: "Night Glass",
    highlights: [
      "Chrome floats on frosted glass: header, rail, phone dock, sheets and palette.",
      "Data surfaces stay matte and readable under the glass.",
      "The phone dock puts the space menu and search either side of one round capture button.",
      "A space opens on a cover sheet with its name set large, a one-line summary and its types as a keyed ledger.",
      "The space home reports what was written recently and which fields each write changed.",
      "The whole space is drawn as one map at the bottom of the home.",
      "A record is one specimen sheet: title and folio in a band, properties in a sticky margin, history folded away.",
      "Dates read in one format on the record, its properties and the schedule.",
      "Tables read as ledgers with a pinned title, labelled headers, and visible hover and selection.",
      "The palette groups results with counts, marks the active row, and moves only changed rows between searches.",
      "The phone top bar names the current space.",
      "The phone bottom bar marks the active destination.",
      "A record's save state stays a quiet pill until there is something to save.",
      "Schema, members, settings, trash and sign-in share one page header, section rules and keyed ledgers.",
    ],
    details: [
      "A clean record has no floating save pill; unsaved changes save from the header on a wide screen and from the bar above the phone navigation.",
      "The table header shows the property label; the stored key moves to a tooltip and a hover chip.",
      "The schedule opens on its title, with List/Calendar at the far edge, and a view with nothing due says so in one line.",
      "A phone's pinned title column shows a whole record name, and the table still scrolls.",
      "The writing surface sits in one shell; a phone opens it full-screen with Save in the toolbar.",
      "Editing a select, relation or recurrence cell on a phone opens one sheet that names the property and record.",
      "The map names every record on a wide screen and the five best-connected on a phone.",
      "Property names carry the accent in ledgers, on the record and on the schema page.",
      "Capture's icon trigger and Type label wear the space accent.",
      "The activity margin reads as a sentence, such as `changed room · status`.",
      "A new record's empty title shows `Untitled <type>` instead of a blank line.",
      "The saved-view strip groups Reorder, the views and New view in one centred cluster.",
      "A gallery cover follows its tile's curved corner, and card actions are round glass buttons.",
      "Every control keeps its 44px target on touch and every input stays at 16px.",
      "Board, gallery and calendar views share the ledger's header, card and empty-state rhythm.",
      "Capture, shortcuts and confirmations share the palette's sheet and field rhythm.",
      "Tags are chips you toggle.",
      "A type's calendar is the same card as the Schedule's.",
    ],
  },
  {
    version: "0.5.1",
    title: "Trust patch",
    highlights: [
      "A record shows the records it points at, not only the records that point at it.",
      "Opening a record from search lands on the sentence that matched, with the query marked.",
      "Renaming a record offers to update the records that mention it before anything is written.",
      "Choose a heading level from the toolbar instead of applying one guessed size.",
      "Paste a URL over selected text to turn it into a link without typing markdown.",
      "Tap the preview to start writing at the end of the note.",
      "Create a missing record straight from link completion.",
      "Opening the editor on a phone keeps the formatting toolbar in view instead of scrolling it away.",
      "Writing on a phone opens a full-screen writing sheet with Save in its toolbar.",
      "Dragging the map on a phone always pans it.",
      "A tap on a map node still opens the record.",
    ],
    details: [
      "The record's address keeps the search query, so a refresh or a shared link lands in the same place.",
      "The matched sentence is centred in view when the record opens.",
      "Clearing the match from the body header leaves the record open without the mark.",
      "The search footer counts one result as “1 result”.",
      "The heading menu offers three levels and turns the current level off when chosen again.",
      "Applying a format near the bottom of a long note keeps the changed line in view.",
      "New lines typed at the bottom of the editor keep the caret in view.",
      "A pasted link keeps the selected words as the link text.",
      "The preview keeps links working; tapping prose opens the writer at the end.",
      "On a phone the formatting controls sit in two rows with full-size tap targets.",
      "The page's navigation and save banner step aside while the writing sheet is open.",
      "Done returns to the page where you left it.",
      "Scrolling away from the editor no longer pulls the page back to it.",
      "Link completion offers Create when the type is named and the title is new, and shows the server's answer if it refuses.",
      "A record that only links out opens its map.",
      "The link count totals both directions.",
      "Outgoing relation rows name the property that makes the connection.",
      "An outgoing body mention says it is mentioned in this body, so it reads apart from a relation to the same record.",
      "Page scrolling on a phone starts outside the map, so the drawing no longer guesses between the page, a pan and a node.",
      "A node can still be dragged with a mouse or pen.",
      "The map's phone hint names drag, tap and the zoom controls.",
      "The rename preview lists each record that mentions this one and how many times.",
      "Renaming only leaves those mentions unresolved, and cancel leaves the title unchanged.",
      "A record edited since the preview is skipped and reported instead of overwritten.",
    ],
  },
  {
    version: "0.5.0",
    title: "Search and links",
    highlights: [
      "Search every record's title and text from the command palette, with the sentence the match came from.",
      "See every record that points at the one you are reading, through a relation or a sentence that names it.",
      "A small map places the record among everything that points at or from it, or shows the whole space.",
      "Link another record by typing [[Type/Title]] in a body.",
      "Format a body from a toolbar or with shortcuts: bold, italic, code, headings, lists, quotes and links.",
      "Type / at the start of a line to choose a format by name, without knowing markdown.",
      "On a wide screen a live preview sits beside the text and updates as you type.",
    ],
    details: [
      "A link with no unique target is marked instead of vanishing.",
      "Linked-from rows name the property that makes the connection.",
      "A mention shows the sentence around the link.",
      "Records that point at the one you are reading appear below its body.",
      "The map stays folded behind a full-width Graph row until you open it.",
      "Drag the map to pan.",
      "Scroll to zoom.",
      "One control resets the map to the whole neighbourhood.",
      "Drag any record on the map to rearrange it, with its connections following.",
      "The arrangement resets when you change record or scope.",
      "Switch the map to the whole space and see the record you are reading at the centre, with the busiest records nearest it.",
      "Section headers on a record carry a small icon, so properties, body, links and history are easier to find by shape.",
      "A list keeps going when you press Enter.",
      "An empty list item leaves the list.",
      "The preview renders the same markdown the saved record shows.",
      "Type [[ and pick from up to twenty matching records.",
      "The record list scrolls without the menu closing.",
      "An inline command inserts a word you can type over.",
      "To format text you have selected, use the toolbar or the shortcut.",
      "A slash inside a code block, mid-sentence or inside a path stays text.",
      "Arrow keys keep the highlighted command in view as the list scrolls.",
      "On a phone the command list takes the editor's width instead of floating as a narrow card.",
      "On a phone a calendar day opens a full-width sheet that scrolls through every task, with its date and close control staying put.",
      "On a phone the toolbar wraps into two rows so every tool is visible.",
      "Every toolbar button is thumb-sized.",
      "Tapping Write puts the caret at the end and raises the keyboard.",
      "Switching to Preview and back keeps the draft's undo history and your selection.",
      "On a phone the save bar sits above the bottom bar and the keyboard instead of covering the field.",
    ],
  },
  {
    version: "0.4.5",
    title: "Schedule views",
    highlights: [
      "Schedule has a Calendar beside its List, with every scheduled type on one month grid.",
      "Snooze a scheduled record for a few days; Undo puts the date back.",
      "Your view, horizon and month are remembered, so a link opens where you left off.",
      "Filter the schedule to one or more types.",
      "Complete a record from a calendar day, with the same Undo as the List.",
    ],
    details: [
      "Tap a day to see its records, each with its type, due phrase and repeat.",
      "Snooze offers one day, three days, a week, or any count you type.",
      "A snoozed record past the horizon counts as due later until its new day.",
      "An empty filtered schedule says which types have nothing due and offers a way back.",
      "The schedule and a type's calendar share one month grid.",
      "Back returns through the views, horizons and months you chose.",
    ],
  },
  {
    version: "0.4.4",
    title: "Usability sweep",
    highlights: [
      "Completing from Schedule or trashing from a record now offers the Undo the table already had.",
      "Tap anywhere on a Schedule row to open the record, with thumb-wide horizon controls that say what they show.",
      "On a phone every saved view is visible at once, and the strip reorders them for the whole space.",
      "Board and gallery cards name their fields, and a gallery cover reads as a tinted band instead of a blank one.",
      "An empty type offers Import CSV beside New record, and the phone Columns panel shows full property names.",
      "A calendar opens on the current week, and Today brings today's row into view.",
      "A relation reads as chips until you ask to change it, and a fresh home leads with Types instead of an empty Recent section.",
    ],
    details: [
      "A completion message names the record it changed, with or without a next due date.",
      "Deleting a space confirms with a message that leaves on its own instead of a warning you must dismiss.",
      "A Schedule row names its type once instead of repeating the type's key.",
      "On a phone the today row stops above the bottom bar instead of sitting behind it.",
      "The Today control is thumb-wide on a touch screen.",
      "The count of records due later is a button that widens the horizon to 30 days.",
      "A long completion label is shortened on Schedule and on a record's schedule line instead of taking the width.",
      "The phone's view button is now More and opens the same menu as the desktop overflow.",
      "View order is saved in the type itself, so it survives a reload and reaches every member.",
      "The default view always sits first, and making another view the default moves it there.",
      "Home recents, palette results and a record's metadata name the type rather than printing its key.",
      "Capture lists types by name, and a required field says only that it is required.",
      "A typed relation stops repeating the type on every target row.",
      "An open relation names the type instead of its key.",
      "On a phone the Columns panel shows each property's full name without a key squeezing it.",
      "The Columns panel no longer tells a touch screen to drag a header edge.",
      "Adding a relation from the table now says that a several-target relation is created in the Schema property library.",
      "The calendar's TODAY label no longer spills into the next day on a narrow phone.",
      "Opening a record no longer reads up to 500 possible relation targets before showing it.",
      "Escape closes the relation picker without leaving the record.",
      "A sheet's Back and Close sit together instead of at opposite ends of the header.",
      "In left-handed mode a record's complete button moves to the thumb side with the rest of the record's actions.",
      "A record's more menu opens its type's editor directly, above Duplicate.",
      "Quick capture asks before throwing away a title or values you typed.",
      "A phone shows an amber dot beside the wordmark while the connection is down.",
      "The palette says it searches titles, which is what it reads today.",
      "The accent reset reads Reset to Lichen instead of looking like a second choice.",
      "The last owner's role and Remove controls are disabled with the reason, instead of failing on the server.",
      "Capture comes before Shortcuts in the header, so the least-used control sits last.",
    ],
  },
  {
    version: "0.4.3",
    title: "Touch interactions",
    highlights: [
      "On a phone the emoji picker opens in front of the form, drops the keyboard and fills the screen with the grid.",
      "The picker remembers recent emoji and opens at the current icon.",
      "Toasts appear above the keyboard, and above the phone bar when the keyboard is down.",
      "The phone type page's toolbar fits five controls in one row, with one View menu and a single change band.",
      "Cancel in the phone search clears the query instead of hiding the field.",
      "Capture opens the type of the page you are on, and switching type keeps the values you entered.",
      "No text on any page renders below 11px.",
    ],
    details: [
      "Custom emoji accept families, flags and other multi-part characters.",
      "Tapping the picker's search raises the keyboard, and the sheet shrinks above it.",
      "A type's header shows — records while its list loads.",
      "The Complete button on Schedule uses each type's own completion label.",
      "Edit type opens that type's editor.",
      "The connection state no longer moves Search and Capture when the signal drops.",
      "The one exception to the 11px floor is the mono key under a desktop table header.",
    ],
  },
  {
    version: "0.4.2",
    title: "Mobile UX",
    highlights: [
      "Every sheet — search, capture, shortcuts, menus — opens above the on-screen keyboard instead of behind it.",
      "Search from the phone bar puts the caret in the field on the first tap.",
      "A table column now resizes by exactly the distance you drag, and no neighbouring column moves.",
      "On a phone the record name stays pinned while the table swipes sideways, and columns are wide enough to read.",
      "The type page fits its toolbar into one row, and a record's title gets its own line.",
      "Every control on a phone is at least 44 × 44, and fields are 16 px, so focusing one no longer zooms the page.",
      "Left-handed mode now covers the table, the phone toolbar and each sheet's Close.",
    ],
    details: [
      "Pages use the full screen on a notched phone, and the bottom bar, toasts and sheet footers clear the home indicator.",
      "Sheets animate open; motion stops when the system asks for reduced motion.",
      "Phones hide the column resize handles; resizing stays a desktop gesture.",
      "Selecting rows keeps the table where you left it.",
      "The pager appears only when there is another page.",
      "A record's id and revision sit behind one mono line with a copy button.",
      "Quick capture asks for the required fields first; the rest open under Other fields.",
      "A board card on a phone shows one actions button, and a calendar chip opens the day's records.",
      "The space chevron sits beside the space name, and a lost connection shows as a dot in the phone bar.",
    ],
  },
  {
    version: "0.4.1",
    title: "Usability fixes",
    highlights: [
      "Choose one shared highlight accent for a space; an owner sets it and everyone's open space changes live.",
      "Give a record an icon from its header or when you create it, and see it everywhere the record appears.",
      "Add a property from the table, choosing one from the library or creating it with a name and format.",
      "Turn on Left-handed mode to move the phone bar, action rows, save buttons, menus and toasts to your thumb.",
      "Sort Select and Multi-select columns by their option order instead of alphabetically.",
      "Open Columns from the table toolbar, with a count of the property columns shown.",
      "Open a select on the last row: its option list stays on screen instead of being clipped.",
      "Read each header's sort direction from its arrow, its label and the Sort panel.",
      "Sign out with a confirmation that warns about an unsaved draft.",
      "Press C to capture a record; the header now advertises the key.",
    ],
    details: [
      "Editors and viewers see the shared accent; only an owner changes it.",
      "A record icon survives Duplicate and Trash and appears in history.",
      "A record without an icon keeps its old layout, with no empty box.",
      "A property added from the table is featured on the record.",
      "A property added from the table is added to this view only; other views keep their columns.",
      "A failed add names the step that failed; Retry finishes without creating a second property.",
      "Handedness is saved in this browser and moves controls only, never text, icons, columns or reading order.",
      "Sorting, filtering, paging and view changes keep the page and table where they are.",
      "A value whose option was deleted sorts after every known option.",
      "The rail puts All spaces, Overview and the space pages above Types.",
      "A phone type row keeps its icon and full name, hiding the key and counts until there is room.",
      "A space's header actions line up with the content below the rail.",
      "The space sheet keeps Reorder beside Close and points to Types when they are below the fold.",
      "Every rail and sheet link carries an icon.",
      "Files are written as schema 4; earlier files still open, but an older version cannot read them, so back up the data directory first.",
    ],
  },
  {
    version: "0.4.0",
    title: "Everyday usability",
    highlights: [
      "Capture a record from any space with the Capture button or C. Only required properties are asked for.",
      "Each space opens on a home page with recent records and every type with its counts.",
      "Select table rows to set one property on all of them.",
      "Command palette (Cmd/Ctrl+K) reaches spaces, types, records and actions.",
      "Press ? or use Shortcuts in the header to see every keyboard shortcut.",
      "A lost connection shows in the header, and a failed session check offers Retry.",
      "Export a type to CSV, download a template, or import records with a preview before anything is written.",
      "Pick a highlight accent for each space from six palettes.",
      "On phones the bottom bar holds the space menu, Capture and Search, and table row actions fold into a menu.",
    ],
    details: [
      "Quick capture remembers the last type you used.",
      "Bulk edits show the property, value and count before writing. Failed rows stay selected for retry.",
      "Space pages share one rail that marks the current page, adds Overview, and becomes a drawer on small screens.",
      "Moving between pages focuses the new heading, and a skip-to-content link is available.",
      "New spaces start at their first type, and empty tables or searches offer the action that fills them.",
      "Toasts pause on hover or focus, and an Undo toast is not replaced by newer ones.",
      "Reorder the space rail's links.",
      "The footer shows the running version and links to these notes.",
      "CSV import creates records only, uses property keys as headers, and refuses rows with problems before writing.",
      "Leaving a page with unsaved changes asks Save, Discard or Stay.",
      "Failed saves keep your text with an inline Retry. A concurrent edit offers Reload, Keep my draft or Save anyway.",
      "Board cards, gallery tiles and calendar chips have Complete, Duplicate and Move to trash. A busy day opens its full list.",
      "View settings edit board grouping, gallery covers and calendar date properties, and can save the current filter as a new view.",
      "Owners can invite, copy, revoke and remove members. Deleting a type or property shows where it is used first, and Trash restores and purges in bulk.",
      "The timezone field filters as you type and offers your device's zone. Timestamps use the space's zone.",
      "Cadence, multi-select and relation editors keep their commit button at the right edge; the date field's Clear and Today match it.",
    ],
  },
  {
    version: "0.3.0",
    title: "Saved views",
    highlights: [
      "Save named table, board, gallery and calendar views on every type.",
      "Each view keeps its own columns, widths, filter and sorts, with one default.",
      "Switch views from the type page; the selected view lives in the URL.",
    ],
  },
  {
    version: "0.2.0",
    title: "Scheduling",
    highlights: [
      "Give a type a due date, a recurrence and a last-completed stamp.",
      "Complete a record and let the next due date advance from the completion day.",
      "See overdue and upcoming work on the Schedule page and in the rail badge.",
      "Set the space's timezone so due dates are calendar days where you live.",
    ],
  },
  {
    version: "0.1.0",
    title: "First release",
    highlights: [
      "Create spaces, invite people and choose owner, editor or viewer.",
      "Define your own types and properties, then write records as markdown files.",
      "Filter, sort and edit the live table; read history and recover from trash.",
    ],
  },
];
