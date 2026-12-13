import { Link } from "react-router";

import type { ObjectSummary, PropertyDef, ViewDef } from "@/api/types";
import { PropertyValue } from "@/components/property-cell";
import { Button } from "@/components/ui/controls";
import { ThingIcon } from "@/components/thing-icon";
import { useThumbHandedness } from "@/components/handedness";
import { CardActions } from "@/components/views/card-actions";
import { TONE_SURFACE } from "@/components/views/tone";
import { cn } from "@/lib/cn";
import { useCompactWidth } from "@/lib/media";
import { groupRows, rowTone } from "@/lib/views";

interface BoardViewProps {
  spaceId: string;
  /** The space's calendar zone for timestamp values. */
  timeZone?: string;
  view: ViewDef;
  rows: ObjectSummary[];
  properties: PropertyDef[];
  canEdit: boolean;
  completing: boolean;
  pendingRows: ReadonlySet<string>;
  verb: string;
  onOpenSettings: () => void;
  onComplete: (row: ObjectSummary) => void;
  onDuplicate: (row: ObjectSummary) => void;
  onTrash: (row: ObjectSummary) => void;
}

/** A board: one lane per select option, cards carrying the view's columns. */
export function BoardView({
  spaceId,
  timeZone,
  view,
  rows,
  properties,
  canEdit,
  completing,
  pendingRows,
  verb,
  onOpenSettings,
  onComplete,
  onDuplicate,
  onTrash,
}: BoardViewProps) {
  const propertyByKey = new Map(properties.map((property) => [property.key, property]));
  const group = view.group_by ? propertyByKey.get(view.group_by) : undefined;
  const cards = view.columns.filter((key) => key !== "title");

  if (!group) {
    return (
      <div className="mt-6 grid max-w-[52ch] gap-3 border-t rule pt-4">
        <p className="text-muted">
          This board needs a select property to group by.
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

  const handedness = useThumbHandedness();
  const compact = useCompactWidth();
  const lanes = groupRows(rows, group);

  return (
    <div className="mt-6">
      <div className="overflow-x-auto overscroll-x-contain pb-2">
        <div className="flex items-start gap-3">
          {lanes.map((lane) => (
            <section
              key={lane.key || "no-value"}
              aria-label={lane.label}
              className="min-w-[15rem] flex-1 basis-[17rem] border-t rule pt-2 max-w-[24rem]"
            >
              <div className="flex items-baseline justify-between gap-2 border-b rule px-1 pb-1.5">
                <span className="label truncate">{lane.label}</span>
                <span className="label tnum">{lane.rows.length}</span>
              </div>
              {lane.rows.length === 0 ? (
                <p className="mt-2 px-1 text-[length:var(--text-small)] text-faint">
                  No records
                </p>
              ) : (
                <ul className="mt-2 grid gap-1.5">
                  {lane.rows.map((row) => {
                    const tone = rowTone(view, row, properties);
                    return (
                      <li key={row.id} className="relative">
                        <div
                          className={cn(
                            "absolute top-1 z-10",
                            handedness === "left" ? "left-1" : "right-1",
                          )}
                        >
                          <CardActions
                            row={row}
                            canEdit={canEdit}
                            completing={completing}
                            pending={pendingRows.has(row.id)}
                            showComplete={
                              row.schedule !== undefined && row.schedule.status !== "done"
                            }
                            verb={verb}
                            onComplete={() => onComplete(row)}
                            onDuplicate={() => onDuplicate(row)}
                            onTrash={() => onTrash(row)}
                            menuCompleteOnCoarse
                          />
                        </div>
                        <Link
                          to={`/s/${spaceId}/o/${row.id}`}
                          data-tone={tone ?? undefined}
                          className={cn(
                            "block rounded-[16px] border border-line px-2.5 py-2 transition-colors hover:border-line-strong",
                            tone ? TONE_SURFACE[tone] : "bg-surface",
                            handedness === "left"
                              ? "pl-[4.75rem] pointer-coarse:pl-12"
                              : "pr-[4.75rem] pointer-coarse:pr-12",
                          )}
                        >
                          <span className="flex items-start gap-1.5">
                            {row.icon ? (
                              <ThingIcon
                                icon={row.icon}
                                name={row.title}
                                size="sm"
                                className="mt-0.5"
                              />
                            ) : null}
                            <span
                              title={row.title}
                              className="line-clamp-2 min-w-0 text-[length:var(--text-small)] font-medium leading-snug text-ink"
                            >
                              {row.title}
                            </span>
                          </span>
                          {cards.length > 0 ? (
                            <dl className="mt-1 grid gap-0.5">
                              {cards.map((key) => {
                                const property = propertyByKey.get(key);
                                if (!property) {
                                  return (
                                    <div key={key} className="font-mono text-[11px] text-faint">
                                      {key}
                                    </div>
                                  );
                                }
                                return (
                                  <div
                                    key={key}
                                    className="flex min-w-0 items-baseline gap-1.5 text-data"
                                  >
                                    <dt className="shrink-0 text-[11px] text-faint">
                                      {property.name}
                                    </dt>
                                    <dd className="min-w-0 truncate text-muted">
                                      <PropertyValue
                                        property={property}
                                        value={row.values[key]?.value}
                                        label={row.values[key]?.label ?? ""}
                                        targets={row.values[key]?.targets}
                                        missing={row.values[key]?.missing}
                                        schedule={row.schedule}
                                        timeZone={timeZone}
                                      />
                                    </dd>
                                  </div>
                                );
                              })}
                            </dl>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
      {compact ? (
        <p className="mt-2 text-data text-muted">Swipe for lanes · ⋯ for card actions</p>
      ) : null}
    </div>
  );
}
