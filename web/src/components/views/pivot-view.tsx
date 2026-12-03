import type { ObjectSummary, PropertyDef, ViewDef } from "@/api/types";
import { Button, focusRing } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { summarizeColumn, type ColumnSummary } from "@/lib/aggregate";
import type { GridColumn } from "@/lib/grid";
import { groupRows, type BoardLane } from "@/lib/views";

interface PivotViewProps {
  /** The space's calendar zone for timestamp measures. */
  timeZone: string;
  view: ViewDef;
  rows: ObjectSummary[];
  properties: PropertyDef[];
  canEdit: boolean;
  onOpenSettings: () => void;
}

/** Whether a record falls in a lane, with `No value` reading the unset key. */
function belongs(row: ObjectSummary, property: string, lane: BoardLane): boolean {
  const value = row.values[property]?.value;
  const key = typeof value === "string" && value !== "" ? value : null;
  return key === (lane.noValue ? null : lane.key);
}

/** A lane's key that is unique across option keys, unknown values and "No value". */
function laneKey(lane: BoardLane): string {
  return lane.noValue ? "__no_value" : lane.key || "__all";
}

/**
 * A pivot: records counted or measured at the crossing of two select
 * properties. Rows and columns follow their options' saved order, a trailing
 * "No value" lane holds the records that leave one unset, and the totals row
 * and column summarise the same rows the table's footer would — the totals
 * column only when a second select splits the grid, because a one-column
 * pivot would print its single margin twice. A cell is text: the grid never
 * edits a record.
 */
export function PivotView({
  timeZone,
  view,
  rows,
  properties,
  canEdit,
  onOpenSettings,
}: PivotViewProps) {
  const propertyByKey = new Map(properties.map((property) => [property.key, property]));
  const rowProperty = view.row_property
    ? propertyByKey.get(view.row_property)
    : undefined;
  const validRow = rowProperty?.format === "select";

  if (!rowProperty || !validRow) {
    return (
      <div className="mt-6 grid max-w-[52ch] gap-3 border-t rule pt-4">
        <p className="text-muted">
          {rowProperty ? (
            <>
              The saved row property{" "}
              <span className="font-mono">{rowProperty.key}</span> is not a select
              property.
            </>
          ) : view.row_property ? (
            <>
              The saved row property{" "}
              <span className="font-mono">{view.row_property}</span> no longer exists.
            </>
          ) : (
            "This pivot needs a select property to row the grid by."
          )}
        </p>
        {canEdit ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-8 w-fit px-3 text-data pointer-coarse:min-h-11"
            onClick={onOpenSettings}
          >
            Open view settings
          </Button>
        ) : (
          <p className="text-[13px] text-faint">
            Ask an editor to choose a select property in View settings.
          </p>
        )}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <p className="mt-6 border-t rule pt-4 text-muted">
        No records match this view.
      </p>
    );
  }

  // The column dimension is optional: without one, every record shares a
  // single "All records" column. A saved column that no longer resolves reads
  // as that one column rather than emptying the grid.
  const savedColumn = view.column_property;
  const columnProperty = savedColumn ? propertyByKey.get(savedColumn) : undefined;
  const column =
    columnProperty?.format === "select" ? columnProperty : undefined;
  const rowLanes = groupRows(rows, rowProperty);
  const columnLanes: BoardLane[] = column
    ? groupRows(rows, column)
    : [{ key: "", label: "All records", rows, noValue: false }];
  // A totals column repeats the one "All records" column's margins, so it
  // renders only when a column property actually splits the grid.
  const splitByColumn = column !== undefined;

  // The measure: absent means a row count, and a measure property that no
  // longer resolves falls back to that count rather than blanking the grid.
  const metric = view.metric;
  const measureProperty =
    metric && metric.property !== "title"
      ? propertyByKey.get(metric.property)
      : undefined;
  const missingMeasure = Boolean(metric && metric.property !== "title" && !measureProperty);
  const measure: GridColumn =
    measureProperty && metric
      ? {
          key: measureProperty.key,
          label: measureProperty.name,
          format: measureProperty.format,
          display: measureProperty.display,
          summary: metric.kind,
        }
      : {
          key: "title",
          label: "Records",
          summary: "rows",
        };
  const counting = measure.key === "title";

  const summarise = (bucket: ObjectSummary[]): ColumnSummary =>
    summarizeColumn(measure, bucket, timeZone);
  const grandSummary = summarise(rows);

  const rowWarning =
    savedColumn && !column
      ? columnProperty
        ? `The saved column property ${columnProperty.key} is not a select property. The pivot reads as one column.`
        : `The saved column property ${savedColumn} no longer exists. The pivot reads as one column.`
      : null;
  const measureWarning = missingMeasure
    ? `The saved measure property ${metric?.property ?? ""} no longer exists. Cells count the records.`
    : null;

  return (
    <div className="mt-6">
      {rowWarning ? (
        <p className="mb-3 border-l border-warning pl-3 text-data text-warning">
          {rowWarning}
        </p>
      ) : null}
      {measureWarning ? (
        <p className="mb-3 border-l border-warning pl-3 text-data text-warning">
          {measureWarning}
        </p>
      ) : null}

      <div
        role="region"
        aria-label={`${view.name} pivot`}
        tabIndex={0}
        className={cn(
          "max-h-[70dvh] max-w-full overflow-auto overscroll-contain rounded-[16px] border border-line bg-surface",
          focusRing,
        )}
      >
        <table className="w-max border-collapse text-left">
          <caption className="sr-only">
            {`${rowProperty.name} by ${columnProperty?.name ?? "all records"}: ${counting ? "record counts" : measure.label}`}
          </caption>
          <thead className="sticky top-0 z-30 bg-raised">
            <tr className="border-b rule">
              <th
                scope="col"
                className="sticky left-0 z-40 min-w-32 border-r rule bg-raised px-3 py-2"
              >
                <span className="label">{rowProperty.name}</span>
              </th>
              {columnLanes.map((lane) => (
                <th
                  key={laneKey(lane)}
                  scope="col"
                  className="min-w-24 px-3 py-2 text-right"
                >
                  <span
                    className={cn(
                      "label whitespace-nowrap",
                      lane.noValue && "text-faint",
                    )}
                  >
                    {lane.label}
                  </span>
                </th>
              ))}
              {splitByColumn ? (
                <th
                  scope="col"
                  className="border-l rule bg-raised px-3 py-2 text-right"
                >
                  <span className="label">Total</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rowLanes.map((lane) => {
              const rowSummary = summarise(lane.rows);
              return (
                <tr key={laneKey(lane)} className="border-b rule">
                  <th
                    scope="row"
                    className="sticky left-0 z-20 min-w-32 border-r rule bg-surface px-3 py-2"
                  >
                    <span
                      className={cn(
                        "block truncate text-[13px] font-medium text-ink",
                        lane.noValue && "text-muted",
                      )}
                    >
                      {lane.label}
                    </span>
                  </th>
                  {columnLanes.map((columnLane) => {
                    const bucket = column
                      ? lane.rows.filter((row) => belongs(row, column.key, columnLane))
                      : lane.rows;
                    const summary = summarise(bucket);
                    return (
                      <td
                        key={laneKey(columnLane)}
                        aria-label={summary.long}
                        title={summary.long}
                        className="px-3 py-2 text-right font-mono text-[13px] tnum text-ink"
                      >
                        {summary.short}
                      </td>
                    );
                  })}
                  {splitByColumn ? (
                    <td
                      aria-label={rowSummary.long}
                      title={rowSummary.long}
                      className="border-l rule px-3 py-2 text-right font-mono text-[13px] tnum text-ink"
                    >
                      {rowSummary.short}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t rule">
              <th
                scope="row"
                className="sticky left-0 z-20 border-r rule bg-surface px-3 py-2"
              >
                <span className="text-[13px] font-medium text-ink">Total</span>
              </th>
              {columnLanes.map((columnLane) => {
                const bucket = column
                  ? rows.filter((row) => belongs(row, column.key, columnLane))
                  : rows;
                const summary = summarise(bucket);
                return (
                  <td
                    key={laneKey(columnLane)}
                    aria-label={summary.long}
                    title={summary.long}
                    className="px-3 py-2 text-right font-mono text-[13px] tnum text-ink"
                  >
                    {summary.short}
                  </td>
                );
              })}
              {splitByColumn ? (
                <td
                  aria-label={grandSummary.long}
                  title={grandSummary.long}
                  className="border-l rule bg-surface px-3 py-2 text-right font-mono text-[13px] tnum text-ink"
                >
                  {grandSummary.short}
                </td>
              ) : null}
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="mt-2 text-data text-faint">
        {counting
          ? "Each cell counts the records that share its row and column."
          : `Each cell summarises ${measure.label} over the records that share its row and column.`}
      </p>
    </div>
  );
}
