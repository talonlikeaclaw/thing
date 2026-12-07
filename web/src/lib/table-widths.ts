import type { ViewDef } from "@/api/types";
import { clampWidth, defaultWidth } from "@/lib/views";

/** A pointer must travel this far before a resize starts. */
export const DRAG_THRESHOLD = 3;

/**
 * Phone widths. A phone paints these regardless of the view's saved desktop
 * widths: 152 fits a short record name beside the title, leaves more of the
 * first property visible, and 104 is the floor where a 12 px mono value shows
 * six characters. A header whose longest word needs more widens its column
 * through `headerMinimum`, so no name splits inside a word.
 */
export const COMPACT_TITLE_WIDTH = 152;
export const COMPACT_COLUMN_WIDTH = 104;

/** One character's advance in the header's mono label size and tracking. */
export const HEADER_LABEL_ADVANCE = 7.6;
/** The header cell's right padding; the format words must clear it. */
export const HEADER_RIGHT_PADDING = 8;
/** The header cell's leading inset; the sort glyph never touches the rule. */
export const HEADER_LEFT_PADDING = 4;
/** The sort arrow, a format glyph and the gaps that separate them from a name. */
const HEADER_SORT_ADVANCE = 11;
const HEADER_GLYPH_ADVANCE = 11;
const HEADER_GAP = 4;

/**
 * The narrowest phone column that keeps every word of a header whole. A name
 * wraps only between words; the longest word sets the floor. A calculated
 * column carries two format glyphs, a stored one carries one, and both sit
 * beside the name on a phone.
 */
export function headerMinimum(
  label: string,
  { format = false, calculated = false }: { format?: boolean; calculated?: boolean } = {},
): number {
  const longest = label
    .trim()
    .split(/\s+/)
    .reduce((width, word) => Math.max(width, [...word].length), 0);
  const glyphs = format
    ? calculated
      ? HEADER_GLYPH_ADVANCE * 2 + HEADER_GAP
      : HEADER_GLYPH_ADVANCE
    : 0;
  const gaps = format ? HEADER_GAP * 2 : HEADER_GAP;
  return (
    Math.ceil(longest * HEADER_LABEL_ADVANCE) +
    HEADER_LEFT_PADDING +
    HEADER_RIGHT_PADDING +
    gaps +
    glyphs +
    HEADER_SORT_ADVANCE +
    1
  );
}

/**
 * The width one column paints: its saved width, clamped. There is no
 * proportional fit — a wide window gets a filler column instead of narrower
 * data columns, so a drag moves the column under the finger and nothing else.
 */
export function savedWidth(view: ViewDef, key: string): number {
  return clampWidth(defaultWidth(view, key));
}

/** Every flex column's painted width, in render order. */
export function savedWidths(
  view: ViewDef,
  keys: readonly string[],
  compact = false,
  minimums: Readonly<Record<string, number>> = {},
): Record<string, number> {
  const widths: Record<string, number> = {};
  for (const key of keys) {
    widths[key] = compact
      ? Math.max(
          key === "title" ? COMPACT_TITLE_WIDTH : COMPACT_COLUMN_WIDTH,
          minimums[key] ?? 0,
        )
      : savedWidth(view, key);
  }
  return widths;
}

export interface WidthPlan {
  /** Painted width per key; always the saved width. */
  widths: Record<string, number>;
  /** The empty trailing column that absorbs the window's leftover space. */
  filler: number;
  /** The table's CSS width in pixels. */
  tableWidth: number;
}

/**
 * The table's width model. `fixed` is every column that is not a data column
 * (selection, add-property, the trailing spacer and the action rail). The
 * table fills `port` exactly when the columns fit and grows past it — one
 * scroller, no reflow — when they do not.
 */
export function widthPlan(
  widths: Readonly<Record<string, number>>,
  port: number,
  fixed: number,
): WidthPlan {
  let sum = 0;
  for (const width of Object.values(widths)) {
    sum += width;
  }
  const filler = Math.max(0, port - fixed - sum);
  return { widths: { ...widths }, filler, tableWidth: fixed + sum + filler };
}

/** Pixels a pointer has travelled since it went down. */
export function dragDelta(startX: number, clientX: number): number {
  return Math.round(clientX - startX);
}

/** Whether a drag has travelled far enough to resize anything. */
export function dragMoved(startX: number, clientX: number): boolean {
  return Math.abs(dragDelta(startX, clientX)) >= DRAG_THRESHOLD;
}

/** The width a drag paints: the start width plus the distance dragged. */
export function dragWidth(
  startWidth: number,
  startX: number,
  clientX: number,
): number {
  return clampWidth(startWidth + dragDelta(startX, clientX));
}
