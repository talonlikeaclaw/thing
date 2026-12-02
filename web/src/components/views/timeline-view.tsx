import { Link } from "react-router";

import type { ObjectSummary, PropertyDef, ViewDef } from "@/api/types";
import { ThingIcon } from "@/components/thing-icon";
import { Button, focusRing } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { formatDay } from "@/lib/display";
import {
  addDays,
  daysBetween,
  groupRows,
  timelineSpan,
  type TimelineSpan,
} from "@/lib/views";

/** One day's width on the ruler; a bar's reach follows it exactly. */
const DAY_WIDTH = 34;
/** The fixed record column beside the scrollable ruler. */
const LABEL_WIDTH = "13rem";
const TRACK_BACKGROUND = `repeating-linear-gradient(to right, var(--color-line) 0 1px, transparent 1px ${DAY_WIDTH}px)`;

const SHORT_DAY = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const MONTH_DAY = new Intl.DateTimeFormat(undefined, {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function shortDay(day: string): string {
  return SHORT_DAY.format(new Date(`${day}T00:00:00Z`));
}

function monthDay(day: string): string {
  return MONTH_DAY.format(new Date(`${day}T00:00:00Z`));
}

interface TimelineViewProps {
  spaceId: string;
  view: ViewDef;
  rows: ObjectSummary[];
  properties: PropertyDef[];
  canEdit: boolean;
  onOpenSettings: () => void;
}

interface PlacedRow {
  row: ObjectSummary;
  span: TimelineSpan;
}

/**
 * A timeline: a day-granularity ruler in the space's calendar days, with each
 * record drawn from its date property to its end property. A bar without an
 * end, or with an end before its start, covers its start day. Optional lanes
 * follow the select's saved option order.
 */
export function TimelineView({
  spaceId,
  view,
  rows,
  properties,
  canEdit,
  onOpenSettings,
}: TimelineViewProps) {
  const propertyByKey = new Map(properties.map((property) => [property.key, property]));
  const dateProperty = view.date_property
    ? propertyByKey.get(view.date_property)
    : undefined;
  const validDate = dateProperty?.format === "date";

  if (!dateProperty || !validDate) {
    return (
      <div className="mt-6 grid max-w-[52ch] gap-3 border-t rule pt-4">
        <p className="text-muted">
          {dateProperty ? (
            <>
              The saved date property{" "}
              <span className="font-mono">{dateProperty.key}</span> is not a date.
            </>
          ) : view.date_property ? (
            <>
              The saved date property{" "}
              <span className="font-mono">{view.date_property}</span> no longer exists.
            </>
          ) : (
            "This timeline needs a date property to place records on a day."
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
            Ask an editor to choose a date property in View settings.
          </p>
        )}
      </div>
    );
  }

  const placed: PlacedRow[] = [];
  const placedById = new Map<string, PlacedRow>();
  for (const row of rows) {
    const span = timelineSpan(row, dateProperty.key, view.end_date_property);
    if (!span) {
      continue;
    }
    const entry = { row, span };
    placed.push(entry);
    placedById.set(row.id, entry);
  }

  if (rows.length === 0) {
    return (
      <p className="mt-6 border-t rule pt-4 text-muted">
        No records match this view.
      </p>
    );
  }

  if (placed.length === 0) {
    return (
      <div className="mt-6 grid max-w-[52ch] gap-3 border-t rule pt-4">
        <p className="text-muted">
          No record in this view has a {dateProperty.name} yet, so the timeline is
          empty. Add a date in the table or choose another date property in view
          settings.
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
        ) : null}
      </div>
    );
  }

  const group = view.group_by ? propertyByKey.get(view.group_by) : undefined;
  const grouped = group?.format === "select";
  const lanes = grouped && group ? groupRows(rows, group) : null;
  const sections = lanes ?? [{ key: "", label: "", rows, noValue: false }];
  const hiddenGroup = view.group_by !== undefined && !grouped;

  const from = placed.reduce((earliest, entry) =>
    entry.span.start < earliest ? entry.span.start : earliest,
  placed[0]!.span.start);
  const to = placed.reduce((latest, entry) =>
    entry.span.end > latest ? entry.span.end : latest,
  placed[0]!.span.end);
  const totalDays = daysBetween(from, to) + 1;
  const trackWidth = totalDays * DAY_WIDTH;
  const undated = rows.length - placed.length;

  const months: { key: string; label: string; left: number; width: number }[] = [];
  for (let index = 0; index < totalDays; ) {
    const start = addDays(from, index);
    const month = start.slice(0, 7);
    let end = index + 1;
    while (end < totalDays && addDays(from, end).slice(0, 7) === month) {
      end += 1;
    }
    months.push({
      key: month,
      label: monthDay(start),
      left: index * DAY_WIDTH,
      width: (end - index) * DAY_WIDTH,
    });
    index = end;
  }

  const tickStep = totalDays <= 45 ? 1 : totalDays <= 180 ? 7 : 30;
  const ticks: { key: string; label: string; left: number }[] = [];
  for (let index = 0; index < totalDays; index += tickStep) {
    const day = addDays(from, index);
    ticks.push({
      key: day,
      label: tickStep === 1 ? String(Number(day.slice(8, 10))) : shortDay(day),
      left: index * DAY_WIDTH,
    });
  }

  function spanLabel(span: TimelineSpan): string {
    return span.days === 1
      ? shortDay(span.start)
      : `${shortDay(span.start)} – ${shortDay(span.end)}`;
  }

  return (
    <div className="mt-6">
      {hiddenGroup ? (
        <p className="mb-3 border-l border-warning pl-3 text-data text-warning">
          The saved lane property <span className="font-mono">{view.group_by}</span> is
          not a select property. The timeline reads without lanes.
        </p>
      ) : null}

      <div
        role="region"
        aria-label={`${view.name}, ${shortDay(from)} to ${shortDay(to)}`}
        tabIndex={0}
        className={cn(
          "w-fit max-w-full overflow-x-auto overscroll-x-contain rounded-[16px] border border-line bg-surface",
          focusRing,
        )}
      >
        <div style={{ width: `calc(${LABEL_WIDTH} + ${trackWidth}px)` }}>
          <div className="flex border-b rule bg-surface">
            <div
              className="sticky left-0 z-20 flex shrink-0 items-center border-r rule bg-surface px-3"
              style={{ width: LABEL_WIDTH }}
            >
              <span className="label">Record</span>
            </div>
            <div
              aria-hidden
              className="relative h-12 shrink-0 overflow-hidden"
              style={{ width: trackWidth, backgroundImage: TRACK_BACKGROUND }}
            >
              {months.map((month) => (
                <span
                  key={month.key}
                  className="absolute top-1 overflow-hidden px-1.5 text-[11px] font-medium whitespace-nowrap text-muted"
                  style={{ left: month.left, width: month.width }}
                >
                  {month.label}
                </span>
              ))}
              {ticks.map((tick) => (
                <span
                  key={tick.key}
                  className={cn(
                    "absolute bottom-1 px-1 font-mono text-[11px] whitespace-nowrap text-faint",
                    tickStep === 1 ? "tnum" : null,
                  )}
                  style={{ left: tick.left }}
                >
                  {tick.label}
                </span>
              ))}
            </div>
          </div>

          {sections.map((lane) => {
            const timed = lane.rows.flatMap((row) => {
              const entry = placedById.get(row.id);
              return entry ? [entry] : [];
            });
            return (
              <section
                key={lane.noValue ? "__no_value" : lane.key || "__all"}
                aria-label={lane.label || undefined}
              >
                {lanes ? (
                  <div className="flex border-b rule bg-inset/50">
                    <div
                      className="sticky left-0 z-20 flex shrink-0 items-baseline justify-between gap-2 border-r rule bg-inset px-3 py-1.5"
                      style={{ width: LABEL_WIDTH }}
                    >
                      <h3 className="label truncate">{lane.label}</h3>
                      <span className="label tnum">{timed.length}</span>
                    </div>
                    <div
                      aria-hidden
                      className="shrink-0"
                      style={{ width: trackWidth, backgroundColor: "var(--color-inset)" }}
                    />
                  </div>
                ) : null}

                {timed.map(({ row, span }) => (
                  <Link
                    key={row.id}
                    to={`/s/${spaceId}/o/${row.id}`}
                    aria-label={`${row.title}, ${span.days === 1 ? shortDay(span.start) : `${shortDay(span.start)} to ${shortDay(span.end)}`}`}
                    title={`${row.title} · ${formatDay(span.start)}${span.days === 1 ? "" : ` – ${formatDay(span.end)}`}`}
                    className="flex min-h-11 w-full items-stretch border-b rule bg-surface transition-colors last:border-b-0 hover:bg-raised/60 pointer-coarse:min-h-12"
                  >
                    <div
                      className="sticky left-0 z-10 flex min-w-0 shrink-0 items-center gap-2 border-r rule bg-inherit px-3 py-2"
                      style={{ width: LABEL_WIDTH }}
                    >
                      {row.icon ? (
                        <ThingIcon
                          icon={row.icon}
                          name={row.title}
                          size="sm"
                          className="shrink-0"
                        />
                      ) : null}
                      <span className="min-w-0">
                        <span className="block truncate text-[length:var(--text-small)] font-medium text-ink">
                          {row.title}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] text-faint">
                          {spanLabel(span)}
                        </span>
                      </span>
                    </div>
                    <div
                      className="relative shrink-0"
                      style={{ width: trackWidth, backgroundImage: TRACK_BACKGROUND }}
                    >
                      <span
                        aria-hidden
                        className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full border border-accent/70 bg-[color-mix(in_srgb,var(--color-accent)_24%,transparent)]"
                        style={{
                          left: daysBetween(from, span.start) * DAY_WIDTH + 2,
                          width: Math.max(span.days * DAY_WIDTH - 4, 8),
                        }}
                      />
                    </div>
                  </Link>
                ))}
              </section>
            );
          })}
        </div>
      </div>

      <p className="mt-2 text-data text-faint">
        {undated === 0
          ? "Every record in this view has a date."
          : `${undated} ${undated === 1 ? "record has" : "records have"} no ${dateProperty.name} and ${undated === 1 ? "is" : "are"} not drawn.`}
      </p>
    </div>
  );
}
