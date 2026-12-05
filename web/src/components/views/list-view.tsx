import type { ObjectSummary, PropertyDef, ViewDef } from "@/api/types";
import { CardActions } from "@/components/views/card-actions";
import { RecordSummary } from "@/components/views/record-summary";
import { ROW_HEIGHT } from "@/components/views/tone";
import { cn } from "@/lib/cn";
import { useCoarsePointer, useNarrowWidth } from "@/lib/media";
import { groupRows, rowTone } from "@/lib/views";

const NO_PENDING_ROWS: ReadonlySet<string> = new Set();

interface ListViewProps {
  spaceId: string;
  /** The space's calendar zone for timestamp values. */
  timeZone?: string;
  view: ViewDef;
  rows: ObjectSummary[];
  properties: PropertyDef[];
  canEdit?: boolean;
  completing?: boolean;
  pendingRows?: ReadonlySet<string>;
  verb?: string;
  onComplete?: (row: ObjectSummary) => void;
  onDuplicate?: (row: ObjectSummary) => void;
  onTrash?: (row: ObjectSummary) => void;
}

/**
 * A list: a title-led row with its due state, row actions and inline columns,
 * section headers when the view groups by a select, and the first matching
 * rule's tone.
 */
export function ListView({
  spaceId,
  timeZone,
  view,
  rows,
  properties,
  canEdit = false,
  completing = false,
  pendingRows = NO_PENDING_ROWS,
  verb = "Complete",
  onComplete = () => undefined,
  onDuplicate = () => undefined,
  onTrash = () => undefined,
}: ListViewProps) {
  const narrow = useNarrowWidth();
  const coarse = useCoarsePointer();
  const propertyByKey = new Map(properties.map((property) => [property.key, property]));
  const group = view.group_by ? propertyByKey.get(view.group_by) : undefined;
  const columns = view.columns.filter((key) => key !== "title");
  const lanes = group ? groupRows(rows, group) : null;
  // A coarse pointer never trades a finger-sized target for a shorter line.
  const density = view.row_height ?? "regular";
  const rowHeight =
    ROW_HEIGHT[coarse && density === "compact" ? "regular" : density] ??
    ROW_HEIGHT.regular ??
    "py-1.5";

  if (rows.length === 0) {
    return (
      <div className="mt-6 rounded-card-lg border border-line bg-surface px-4 py-5 sm:px-5">
        <p className="text-[13px] text-muted">No records match this view.</p>
      </div>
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

      {sections.map((lane) => {
        const laneOption =
          group?.format === "select" && lane.key
            ? group.options?.find((option) => option.key === lane.key)
            : undefined;
        return (
          <section key={lane.key || "no-value"} aria-label={lane.label || undefined}>
            {lanes ? (
              <div className="flex items-baseline justify-between gap-2 border-b rule px-1 pb-1.5">
                <h2 className="label flex min-w-0 items-center gap-1.5">
                  {laneOption ? (
                    <span
                      aria-hidden
                      className="size-2 shrink-0 rounded-full border border-line-strong"
                      style={{ backgroundColor: laneOption.color }}
                    />
                  ) : null}
                  <span className="truncate">{lane.label}</span>
                </h2>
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
                const actions = canEdit ? (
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
                    plain
                    showVerb
                  />
                ) : null;
                return (
                  <li key={row.id} className="border-b rule last:border-b-0">
                    <RecordSummary
                      spaceId={spaceId}
                      row={row}
                      columns={columns}
                      propertyByKey={propertyByKey}
                      timeZone={timeZone}
                      tone={tone ?? undefined}
                      rowClassName={rowHeight}
                      inlineFacts={narrow ? 2 : 4}
                      actions={actions}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
