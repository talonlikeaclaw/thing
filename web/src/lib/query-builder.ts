import type { Filter, PropertyDef, TypeDef } from "@/api/types";
import { filterChoices, type ColumnChoice } from "@/lib/filter";

/** The only sort keys a saved query accepts; one order must mean one thing. */
export const QUERY_SORT_COLUMNS = [
  { key: "title", label: "Title" },
  { key: "updated_at", label: "Updated" },
] as const;

/** The empty filter a new query starts with; it passes every record. */
export function emptyQueryFilter(): Filter {
  return { op: "and", conditions: [] };
}

/**
 * The filter columns every named type carries with the same format. A query
 * condition must validate against each type, so a key one type lacks — or
 * reads in another format — never appears in the condition picker.
 */
export function commonQueryColumns(
  details: readonly TypeDef[],
  properties: readonly PropertyDef[],
): ColumnChoice[] {
  const [first, ...rest] = details;
  if (!first) {
    return [];
  }
  const others = rest.map(
    (type) => new Map(filterChoices(type, [...properties]).map((column) => [column.key, column.format])),
  );
  return filterChoices(first, [...properties]).filter((column) =>
    others.every((formats) => formats.get(column.key) === column.format),
  );
}

/**
 * A type shape carrying only the common filter columns, so the shared
 * `FilterConditions` editor offers exactly what every named type can answer.
 */
export function queryFilterType(
  details: readonly TypeDef[],
  properties: readonly PropertyDef[],
): TypeDef | undefined {
  const [first] = details;
  const columns = commonQueryColumns(details, properties);
  if (!first || columns.length === 0) {
    return undefined;
  }
  return {
    ...first,
    key: "query",
    name: "Query",
    name_plural: "Queries",
    icon: null,
    schedule: false,
    schedule_labels: undefined,
    implicit_properties: undefined,
    properties: columns
      .filter((column) => column.key !== "title")
      .map((column) => ({ key: column.key, required: false, featured: true })),
    views: [],
    default_view: "table",
    layout: null,
  };
}
