import { Link } from "react-router";

import type { ObjectSummary, PropertyDef, Tone, ViewDef } from "@/api/types";
import { PropertyValue } from "@/components/property-cell";
import { ThingIcon } from "@/components/thing-icon";
import { cn } from "@/lib/cn";
import { groupRows, rowTone } from "@/lib/views";

const TONE_SURFACE: Record<Tone, string> = {
  accent:
    "bg-[color-mix(in_srgb,var(--color-accent)_9%,var(--color-surface))] hover:bg-[color-mix(in_srgb,var(--color-accent)_13%,var(--color-surface))]!",
  warning:
    "bg-[color-mix(in_srgb,var(--color-warning)_11%,var(--color-surface))] hover:bg-[color-mix(in_srgb,var(--color-warning)_16%,var(--color-surface))]!",
  danger:
    "bg-[color-mix(in_srgb,var(--color-danger)_10%,var(--color-surface))] hover:bg-[color-mix(in_srgb,var(--color-danger)_15%,var(--color-surface))]!",
};

const ROW_HEIGHT: Record<string, string> = {
  compact: "py-0.5",
  regular: "py-1.5",
  relaxed: "py-2.5",
};

interface ListViewProps {
  spaceId: string;
  /** The space's calendar zone for timestamp values. */
  timeZone?: string;
  view: ViewDef;
  rows: ObjectSummary[];
  properties: PropertyDef[];
}

/**
 * A list: one line per record, its inline columns beside the title, section
 * headers when the view groups by a select, and the first matching rule's tone.
 */
export function ListView({
  spaceId,
  timeZone,
  view,
  rows,
  properties,
}: ListViewProps) {
  const propertyByKey = new Map(properties.map((property) => [property.key, property]));
  const group = view.group_by ? propertyByKey.get(view.group_by) : undefined;
  const columns = view.columns.filter((key) => key !== "title");
  const lanes = group ? groupRows(rows, group) : null;
  const rowHeight = ROW_HEIGHT[view.row_height ?? "regular"] ?? ROW_HEIGHT.regular;

  if (rows.length === 0) {
    return (
      <p className="mt-6 border-t rule pt-4 text-muted">No records match this view.</p>
    );
  }

  const sections = lanes ?? [{ key: "", label: "", rows, noValue: false }];

  return (
    <div className="mt-6 grid gap-5">
      {view.group_by && !group ? (
        <p className="border-l border-warning pl-3 text-data text-warning">
          The saved group property <span className="font-mono">{view.group_by}</span> no
          longer exists. Choose another one in View settings.
        </p>
      ) : null}

      {sections.map((lane) => (
        <section key={lane.key || "no-value"} aria-label={lane.label || undefined}>
          {lanes ? (
            <div className="flex items-baseline justify-between gap-2 border-b rule px-1 pb-1.5">
              <h3 className="label truncate">{lane.label}</h3>
              <span className="label tnum">{lane.rows.length}</span>
            </div>
          ) : null}

          <ul
            className={cn(
              "overflow-hidden rounded-[16px] border border-line bg-surface",
              lanes ? "mt-1" : null,
            )}
          >
            {lane.rows.map((row) => {
              const tone = rowTone(view, row, properties);
              return (
                <li key={row.id} className="border-b rule last:border-b-0">
                  <Link
                    to={`/s/${spaceId}/o/${row.id}`}
                    data-tone={tone ?? undefined}
                    className={cn(
                      "flex min-h-11 min-w-0 items-baseline gap-2 px-3 transition-colors pointer-coarse:min-h-12",
                      rowHeight,
                      tone ? TONE_SURFACE[tone] : "hover:bg-raised/60",
                    )}
                  >
                    <span className="flex min-w-0 max-w-[45%] shrink-0 items-baseline gap-1.5">
                      {row.icon ? (
                        <ThingIcon
                          icon={row.icon}
                          name={row.title}
                          size="sm"
                          className="shrink-0 self-center"
                        />
                      ) : null}
                      <span
                        title={row.title}
                        className="truncate text-[length:var(--text-small)] font-medium text-ink"
                      >
                        {row.title}
                      </span>
                    </span>

                    {columns.length > 0 ? (
                      <span className="flex min-w-0 flex-1 flex-wrap justify-end gap-x-3 gap-y-0.5 text-data">
                        {columns.map((key) => {
                          const property = propertyByKey.get(key);
                          if (!property) {
                            return (
                              <span key={key} className="font-mono text-[11px] text-faint">
                                {key}
                              </span>
                            );
                          }
                          return (
                            <span
                              key={key}
                              className="inline-flex min-w-0 items-baseline gap-1"
                            >
                              <span className="shrink-0 text-[11px] text-faint">
                                {property.name}
                              </span>
                              <span className="max-w-[14rem] truncate text-muted">
                                <PropertyValue
                                  property={property}
                                  value={row.values[key]?.value}
                                  label={row.values[key]?.label ?? ""}
                                  missing={row.values[key]?.missing}
                                  schedule={row.schedule}
                                  timeZone={timeZone}
                                />
                              </span>
                            </span>
                          );
                        })}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
