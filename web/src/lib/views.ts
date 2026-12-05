import type {
  Condition,
  Filter,
  ObjectSummary,
  PropertyDef,
  PropertyFormat,
  Sort,
  SummaryKind,
  Tone,
  TypeDef,
  ViewDef,
} from "@/api/types";
import { filterFromParams, sortsFromParams } from "@/lib/filter";
import { sameJson, setColumn, TITLE_COLUMN } from "@/lib/schema";

export const MIN_COLUMN_WIDTH = 80;
export const MAX_COLUMN_WIDTH = 800;
export const TITLE_WIDTH = 240;
export const DEFAULT_COLUMN_WIDTH = 140;
/** How many table data columns may freeze beside the title. */
export const MAX_PINNED = 3;
/** How many conditional-formatting rules one view may save. */
export const MAX_RULES = 10;

/**
 * The formats a gallery cover can read: a picture, a photo set, or a select
 * whose option tints the tile. A text or number cover would draw nothing.
 */
export function isCoverFormat(format: PropertyFormat): boolean {
  return format === "image" || format === "attachments" || format === "select";
}

/** The selected view and whether the URL named a key the type no longer has. */
export interface SelectedView {
  view: ViewDef;
  unknown: boolean;
}

/**
 * The URL's view when it exists, else the type's default. `unknown` is true
 * only for a named key that is gone, so the page can repair its URL instead of
 * rendering a mismatch.
 */
export function selectedView(type: TypeDef, key?: string): SelectedView {
  if (key) {
    const named = type.views.find((view) => view.key === key);
    if (named) {
      return { view: named, unknown: false };
    }
  }
  const fallback =
    type.views.find((view) => view.key === type.default_view) ?? type.views[0];
  if (!fallback) {
    throw new Error(`type ${type.key} has no views`);
  }
  return { view: fallback, unknown: Boolean(key) };
}

/** The query a renderer sends: URL overrides win, absent means the saved view. */
export function effectiveQuery(
  view: ViewDef,
  params: URLSearchParams,
): { filter: Filter; sorts: Sort[] } {
  return {
    filter: filterFromParams(params) ?? view.filter,
    sorts: sortsFromParams(params) ?? view.sorts,
  };
}

/** The same query without the page, for any edit that changes the result set. */
export function withoutPage(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  next.delete("page");
  return next;
}

/** Normalizes the omitted `empty` placement so a default sort is not "dirty". */
function normalizedSorts(sorts: Sort[]): Sort[] {
  return sorts.map((sort) => ({
    property: sort.property,
    direction: sort.direction,
    empty: sort.empty ?? "end",
  }));
}

/** Whether the URL carries a filter or sort that differs from the saved view. */
export function queryIsDirty(view: ViewDef, filter: Filter, sorts: Sort[]): boolean {
  return !sameJson(
    { filter, sorts: normalizedSorts(sorts) },
    { filter: view.filter, sorts: normalizedSorts(view.sorts) },
  );
}

/** A column's saved width, or the renderer's default. */
export function defaultWidth(view: ViewDef, key: string): number {
  return view.widths?.[key] ?? (key === TITLE_COLUMN ? TITLE_WIDTH : DEFAULT_COLUMN_WIDTH);
}

/** CSS pixels a table column may occupy. */
export function clampWidth(width: number): number {
  if (!Number.isFinite(width)) {
    return MIN_COLUMN_WIDTH;
  }
  return Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, Math.round(width)));
}

/** A view with one width set, as a layout PATCH sends it. */
export function withWidth(
  view: ViewDef,
  key: string,
  width: number,
): { columns: string[]; widths: Record<string, number> } {
  return {
    columns: [...view.columns],
    widths: { ...view.widths, [key]: clampWidth(width) },
  };
}

function titleFirst(columns: string[]): string[] {
  return [
    TITLE_COLUMN,
    ...columns.filter((column) => column !== TITLE_COLUMN),
  ];
}

/** A view without one column; `title` cannot be hidden. Widths follow. */
export function withoutColumn(
  view: ViewDef,
  key: string,
): { columns: string[]; widths: Record<string, number> } {
  const widths = { ...view.widths };
  if (key === TITLE_COLUMN) {
    return { columns: titleFirst(view.columns), widths };
  }
  delete widths[key];
  return { columns: setColumn(titleFirst(view.columns), key, false), widths };
}

/** A view with one column shown or hidden; `title` stays first. */
export function withColumn(
  view: ViewDef,
  key: string,
  include: boolean,
): { columns: string[]; widths: Record<string, number> } {
  if (!include) {
    return withoutColumn(view, key);
  }
  const widths = { ...view.widths };
  return { columns: setColumn(titleFirst(view.columns), key, true), widths };
}

/**
 * The footer's denylist after one column's summary is turned on or off. The
 * list is absent-means-shown, so turning a summary back on removes the key.
 */
export function footerHiddenWith(
  view: ViewDef,
  key: string,
  summarised: boolean,
): string[] {
  const hidden = view.footer_hidden ?? [];
  if (summarised) {
    return hidden.filter((entry) => entry !== key);
  }
  return hidden.includes(key) ? hidden : [...hidden, key];
}

/**
 * The summary map after one column's measure changes. An empty measure removes
 * the key, so the format's default is never stored twice.
 */
export function footerSummaryWith(
  view: ViewDef,
  key: string,
  measure: SummaryKind | "",
): Record<string, SummaryKind> {
  const next = { ...view.footer_summary };
  if (measure === "") {
    delete next[key];
    return next;
  }
  next[key] = measure;
  return next;
}

/**
 * A view with one column in an exact slot. `title` stays at 0, so the target is
 * clamped to the first movable position; a position menu sends this in one
 * write instead of stepping the column through every slot between.
 */
export function moveViewColumnTo(view: ViewDef, key: string, index: number): string[] {
  const columns = titleFirst(view.columns);
  const from = columns.indexOf(key);
  if (from < 1 || key === TITLE_COLUMN) {
    return columns;
  }
  const to = Math.max(1, Math.min(index, columns.length - 1));
  if (from === to) {
    return columns;
  }
  const next = columns.slice();
  const [moved] = next.splice(from, 1);
  if (moved) {
    next.splice(to, 0, moved);
  }
  return next;
}

/**
 * The 0-based slot one view moves to, or `null` when it is unknown or already
 * at an end. The server takes the target slot, so the client never sends a
 * neighbour key that another writer could have moved. `floor` is the first slot
 * the view may take — 1 for every non-default view, because the default is
 * always slot 0.
 */
export function movedViewSlot(
  views: readonly { key: string }[],
  key: string,
  delta: number,
  floor = 0,
): number | null {
  const from = views.findIndex((view) => view.key === key);
  if (from < 0) {
    return null;
  }
  const to = from + delta;
  if (to < floor || to >= views.length) {
    return null;
  }
  return to;
}

/** One board lane, in the order the board renders it. */
export interface BoardLane {
  key: string;
  label: string;
  rows: ObjectSummary[];
  /** True only for the trailing lane of records without a value. */
  noValue: boolean;
}

/** The raw select key a row carries, or `null` when it has no value. */
function selectKey(row: ObjectSummary, property: string): string | null {
  const value = row.values[property]?.value;
  return typeof value === "string" && value !== "" ? value : null;
}

/**
 * Groups rows into board lanes: the select property's options in their saved
 * order, then unknown values in key order, then `No value` when needed.
 */
export function groupRows(rows: ObjectSummary[], property: PropertyDef): BoardLane[] {
  const lanes = (property.options ?? []).map<BoardLane>((option) => ({
    key: option.key,
    label: option.name,
    rows: [],
    noValue: false,
  }));
  const byKey = new Map(lanes.map((lane) => [lane.key, lane]));
  const unknown = new Map<string, BoardLane>();
  const noValue: ObjectSummary[] = [];

  for (const row of rows) {
    const key = selectKey(row, property.key);
    if (key === null) {
      noValue.push(row);
      continue;
    }
    const known = byKey.get(key);
    if (known) {
      known.rows.push(row);
      continue;
    }
    let lane = unknown.get(key);
    if (!lane) {
      const label = row.values[property.key]?.label.trim();
      lane = { key, label: label || key, rows: [], noValue: false };
      unknown.set(key, lane);
    }
    lane.rows.push(row);
  }

  const orderedUnknown = [...unknown.values()].sort((left, right) =>
    left.key < right.key ? -1 : left.key > right.key ? 1 : 0,
  );
  return noValue.length > 0
    ? [...lanes, ...orderedUnknown, { key: "", label: "No value", rows: noValue, noValue: true }]
    : [...lanes, ...orderedUnknown];
}

/** One record in a tree, in the order it reads: parent before its children. */
export interface TreeRow {
  row: ObjectSummary;
  /** Zero at a root; each parent adds one. */
  depth: number;
  /** The parent this row is drawn under, or `null` at a root. */
  parentId: string | null;
  hasChildren: boolean;
}

/** The first id a relation value holds, whether it stores one id or a list. */
function relationId(value: unknown): string | null {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return typeof value[0] === "string" ? value[0] : null;
  }
  return null;
}

/**
 * A record hierarchy in pre-order. A row whose parent is outside the read is a
 * root; the members of a parent cycle are all roots, so every row is drawn once
 * and none disappears when a parent loop would otherwise have no entry.
 */
export function treeRows(rows: ObjectSummary[], parentProperty: string): TreeRow[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const parentOf = new Map<string, string | null>();
  for (const row of rows) {
    const parent = relationId(row.values[parentProperty]?.value);
    parentOf.set(row.id, parent !== null && byId.has(parent) ? parent : null);
  }

  // A row on a parent loop has no natural root. Walk every chain until it
  // repeats; the repeated stretch is the cycle, and each of its members is
  // promoted to a root below. A row that merely descends from a cycle stays a
  // child of the cycle member it names.
  const cycles = new Set<string>();
  for (const row of rows) {
    const path: string[] = [];
    const seen = new Map<string, number>();
    let current: string | null = row.id;
    while (current !== null) {
      const at = seen.get(current);
      if (at !== undefined) {
        for (const id of path.slice(at)) {
          cycles.add(id);
        }
        break;
      }
      seen.set(current, path.length);
      path.push(current);
      current = parentOf.get(current) ?? null;
    }
  }

  const children = new Map<string, ObjectSummary[]>();
  const roots: ObjectSummary[] = [];
  for (const row of rows) {
    const parent = cycles.has(row.id) ? null : (parentOf.get(row.id) ?? null);
    if (parent === null) {
      roots.push(row);
      continue;
    }
    const bucket = children.get(parent);
    if (bucket) {
      bucket.push(row);
    } else {
      children.set(parent, [row]);
    }
  }

  const ordered: TreeRow[] = [];
  function visit(row: ObjectSummary, depth: number, parentId: string | null) {
    const kids = children.get(row.id) ?? [];
    ordered.push({ row, depth, parentId, hasChildren: kids.length > 0 });
    for (const child of kids) {
      visit(child, depth + 1, row.id);
    }
  }
  for (const root of roots) {
    visit(root, 0, null);
  }
  return ordered;
}

/** A row's raw value for `title` or a property key. */
function rawValue(row: ObjectSummary, key: string): unknown {
  return key === "title" ? row.title : row.values[key]?.value;
}

function isBlank(value: unknown): boolean {
  if (value === undefined || value === null) {
    return true;
  }
  if (typeof value === "string") {
    return value.trim() === "";
  }
  return Array.isArray(value) && value.length === 0;
}

function scalarText(value: unknown): string {
  if (value === undefined || value === null) {
    return "";
  }
  if (Array.isArray(value)) {
    return value.map(scalarText).join(", ");
  }
  return String(value);
}

/** The comparable spelling of a date, datetime or text value. */
function comparableText(format: PropertyFormat, value: unknown): string {
  const text = scalarText(value);
  if (format === "date") {
    return text.slice(0, 10);
  }
  if (format === "datetime") {
    const parsed = Date.parse(text);
    return Number.isNaN(parsed) ? text : String(parsed);
  }
  return text;
}

function sameText(format: PropertyFormat, left: unknown, right: unknown): boolean {
  if (format === "number") {
    const a = Number(left);
    const b = Number(right);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      return a === b;
    }
  }
  return (
    comparableText(format, left).toLowerCase() ===
    comparableText(format, right).toLowerCase()
  );
}

function compareValues(format: PropertyFormat, left: unknown, right: unknown): number | null {
  if (isBlank(left) || isBlank(right)) {
    return null;
  }
  if (format === "number") {
    const a = Number(left);
    const b = Number(right);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      return a < b ? -1 : a > b ? 1 : 0;
    }
  }
  const a = comparableText(format, left);
  const b = comparableText(format, right);
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

function asList(value: unknown): unknown[] | null {
  return Array.isArray(value) ? value : null;
}

/** Whether one row holds an expected element for `in` / `all_in`. */
function holdsElement(format: PropertyFormat, actual: unknown, expected: unknown): boolean {
  if (Array.isArray(actual)) {
    return actual.some((entry) => sameText(format, entry, expected));
  }
  if (format === "number") {
    return sameText(format, actual, expected) || Number(actual) === Number(expected);
  }
  return sameText(format, actual, expected);
}

function memberOf(
  format: PropertyFormat,
  actual: unknown,
  expected: unknown,
  all: boolean,
): boolean {
  if (Array.isArray(expected)) {
    if (expected.length === 0) {
      return false;
    }
    return all
      ? expected.every((entry) => holdsElement(format, actual, entry))
      : expected.some((entry) => holdsElement(format, actual, entry));
  }
  return holdsElement(format, actual, expected);
}

function conditionMatches(
  condition: Condition,
  row: ObjectSummary,
  format: PropertyFormat,
): boolean {
  const actual = rawValue(row, condition.property);
  switch (condition.condition) {
    case "is_empty":
      return isBlank(actual);
    case "is_not_empty":
      return !isBlank(actual);
    default:
      break;
  }
  const expected = condition.value;
  if (expected === undefined || expected === null) {
    return false;
  }
  switch (condition.condition) {
    case "equal":
      if (Array.isArray(actual) && Array.isArray(expected)) {
        return (
          actual.length === expected.length &&
          actual.every((entry, index) => sameText(format, entry, expected[index]))
        );
      }
      return sameText(format, actual, expected);
    case "not_equal":
      return !conditionMatches({ ...condition, condition: "equal" }, row, format);
    case "greater": {
      const order = compareValues(format, actual, expected);
      return order !== null && order > 0;
    }
    case "less": {
      const order = compareValues(format, actual, expected);
      return order !== null && order < 0;
    }
    case "greater_or_equal": {
      const order = compareValues(format, actual, expected);
      return order !== null && order >= 0;
    }
    case "less_or_equal": {
      const order = compareValues(format, actual, expected);
      return order !== null && order <= 0;
    }
    case "contains": {
      const needle = scalarText(expected).toLowerCase();
      if (needle === "") {
        return false;
      }
      const values = asList(actual) ?? [actual];
      return values.some((entry) => scalarText(entry).toLowerCase().includes(needle));
    }
    case "not_contains":
      return !conditionMatches({ ...condition, condition: "contains" }, row, format);
    case "in":
      return memberOf(format, actual, expected, false);
    case "not_in":
      return !memberOf(format, actual, expected, false);
    case "all_in":
      return memberOf(format, actual, expected, true);
  }
}

function filterMatches(
  filter: Filter,
  row: ObjectSummary,
  properties: readonly PropertyDef[],
): boolean {
  if (filter.conditions.length === 0) {
    return true;
  }
  const test = (condition: Condition) =>
    conditionMatches(
      condition,
      row,
      properties.find((property) => property.key === condition.property)?.format ?? "text",
    );
  return filter.op === "or"
    ? filter.conditions.some(test)
    : filter.conditions.every(test);
}

/**
 * The property columns a table freezes beside its title: the view's first
 * `pinned` members, capped at `MAX_PINNED`. Other kinds never pin.
 */
export function pinnedColumns(
  view: ViewDef,
  columns: readonly string[],
): string[] {
  if (view.kind !== "table" || !view.pinned) {
    return [];
  }
  const data = columns.filter((key) => key !== "title");
  return data.slice(0, Math.min(view.pinned, MAX_PINNED));
}

/**
 * The first saved rule whose conditions hold, or `null`. An empty rule matches
 * every row, exactly as an empty view filter does on the server.
 */
export function rowTone(
  view: ViewDef,
  row: ObjectSummary,
  properties: readonly PropertyDef[],
): Tone | null {
  for (const rule of view.rules ?? []) {
    if (filterMatches(rule.when, row, properties)) {
      return rule.tone;
    }
  }
  return null;
}

/**
 * Items keyed by the date `dateOf` returns, preserving the input's order. An
 * empty key leaves the item out; the caller counts those separately.
 */
export function groupByDate<T>(
  items: readonly T[],
  dateOf: (item: T) => string,
): Map<string, T[]> {
  const byDate = new Map<string, T[]>();
  for (const item of items) {
    const date = dateOf(item);
    if (!date) {
      continue;
    }
    const bucket = byDate.get(date);
    if (bucket) {
      bucket.push(item);
    } else {
      byDate.set(date, [item]);
    }
  }
  return byDate;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The day's whole-day index, or `null` when the text is not a real day. */
function dayNumber(day: string): number | null {
  if (!DAY.test(day)) {
    return null;
  }
  const at = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== day) {
    return null;
  }
  return Math.round(at.getTime() / 86_400_000);
}

/** A `YYYY-MM-DD` day moved by whole days, in UTC so no date shifts. */
export function addDays(day: string, delta: number): string {
  const index = dayNumber(day);
  if (index === null) {
    return day;
  }
  return new Date((index + delta) * 86_400_000).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`; `0` when they are not both real days. */
export function daysBetween(from: string, to: string): number {
  const start = dayNumber(from);
  const end = dayNumber(to);
  return start === null || end === null ? 0 : end - start;
}

/** One record's day span: a start and an inclusive end, never shorter than a day. */
export interface TimelineSpan {
  start: string;
  end: string;
  /** Inclusive days the bar covers. */
  days: number;
}

/**
 * The day span a row reads on a timeline. An absent, malformed or earlier end
 * date collapses the bar to its start day.
 */
export function timelineSpan(
  row: ObjectSummary,
  dateProperty: string,
  endDateProperty?: string,
): TimelineSpan | null {
  const start = dateOfRow(dateProperty)(row);
  if (!start) {
    return null;
  }
  const rawEnd = endDateProperty ? dateOfRow(endDateProperty)(row) : "";
  const end = rawEnd && daysBetween(start, rawEnd) >= 0 ? rawEnd : start;
  return { start, end, days: daysBetween(start, end) + 1 };
}

/** The `YYYY-MM-DD` a row stores under `property`, or `""` when it has none. */
export function dateOfRow(property: string): (row: ObjectSummary) => string {
  return (row) => {
    const value = row.values[property]?.value;
    return typeof value === "string" && dayNumber(value) !== null ? value : "";
  };
}

/**
 * Rows keyed by their `YYYY-MM-DD` value, preserving the list's order. A row
 * without a valid date is left out; the calendar counts those separately.
 */
export function recordsByDate(
  rows: ObjectSummary[],
  property: string,
): Map<string, ObjectSummary[]> {
  return groupByDate(rows, dateOfRow(property));
}

/** One cell of a month grid; adjacent-month days keep their real date. */
export interface MonthCell {
  date: string;
  inMonth: boolean;
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** A Monday-first month grid, built entirely in UTC so no date shifts. */
export function monthGrid(year: number, month: number): MonthCell[][] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Math.ceil((offset + days) / 7) * 7;
  const start = Date.UTC(year, month - 1, 1 - offset);

  return Array.from({ length: cells / 7 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = new Date(start + (week * 7 + day) * 86_400_000);
      return {
        date: isoDate(date),
        inMonth: date.getUTCFullYear() === year && date.getUTCMonth() === month - 1,
      };
    }),
  );
}

/**
 * The inclusive date range one month grid paints: its first cell through its
 * last, so the adjacent-month days are filled by the same read.
 */
export function gridRange(month: string): { from: string; to: string } {
  const cells = monthGrid(Number(month.slice(0, 4)), Number(month.slice(5, 7))).flat();
  return { from: cells[0]?.date ?? "", to: cells[cells.length - 1]?.date ?? "" };
}

/** The month a date string belongs to. */
export function monthOf(date: string): string {
  return date.slice(0, 7);
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Whether `value` is a `YYYY-MM` month the calendar helpers can read. */
export function isMonth(value: string): boolean {
  return MONTH.test(value);
}

/** A `YYYY-MM` month as `October 2026`, formatted in UTC so no day shifts. */
export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
}

/** A `YYYY-MM` month's name alone — `October` — formatted in UTC. */
export function monthName(month: string): string {
  return new Intl.DateTimeFormat(undefined, { month: "long", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
}

/** `YYYY-MM` moved by whole months, using UTC arithmetic. */
export function addMonths(month: string, delta: number): string {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const index = Number(monthText);
  if (!Number.isInteger(year) || !Number.isInteger(index)) {
    return month;
  }
  const date = new Date(Date.UTC(year, index - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}
