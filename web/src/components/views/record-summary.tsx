import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router";

import type { ObjectSummary, PropertyDef, Tone } from "@/api/types";
import { PropertyValue } from "@/components/property-cell";
import { ThingIcon } from "@/components/thing-icon";
import { Button } from "@/components/ui/controls";
import { TONE_SURFACE } from "@/components/views/tone";
import { cn } from "@/lib/cn";
import { duePhrase, dueTone } from "@/lib/schedule";

/** The facts a list or tree row carries before the rest fold behind one control. */
const INLINE_FACTS = 4;
/** A fact is a mono label over its value, tracked tighter than a lone field. */
const FACT_LABEL = "label truncate tracking-[0.04em]";
const FACT_VALUE = "mt-0.5 truncate text-[13px] text-ink";

interface RecordSummaryProps {
  spaceId: string;
  row: ObjectSummary;
  /** The view's selected property keys, without `title`. */
  columns: string[];
  propertyByKey: Map<string, PropertyDef>;
  timeZone?: string;
  tone?: Tone;
  /** Vertical rhythm and the row's surface tone. */
  rowClassName?: string;
  /** Horizontal padding; a tree keeps its branch control flush. */
  contentClassName?: string;
  /** A phone tree keeps its row to the title and hierarchy. */
  showFacts?: boolean;
  /** How many facts print before the disclosure; a phone list keeps two. */
  inlineFacts?: number;
  /** The list's trailing actions; a tree leaves them off. */
  actions?: ReactNode;
}

interface RecordFactsProps {
  columns: string[];
  propertyByKey: Map<string, PropertyDef>;
  row: ObjectSummary;
  timeZone?: string;
  className?: string;
  /** The smallest fact column; expanded details take a wider measure. */
  minWidth?: string;
}

function RecordFacts({
  columns,
  propertyByKey,
  row,
  timeZone,
  className,
  minWidth = "7.5rem",
}: RecordFactsProps) {
  return (
    <dl
      className={cn("grid gap-x-6 gap-y-3", className)}
      style={{
        gridTemplateColumns: `repeat(auto-fill, minmax(${minWidth}, 1fr))`,
      }}
    >
      {columns.map((key) => {
        const property = propertyByKey.get(key);
        const cell = row.values[key];
        if (!property) {
          return (
            <div key={key} className="min-w-0">
              <dt
                className={FACT_LABEL}
                title="This property no longer exists."
              >
                {key}
              </dt>
            </div>
          );
        }
        return (
          <div key={key} className="min-w-0">
            <dt className={FACT_LABEL} title={property.name}>
              {property.name}
            </dt>
            <dd
              className={FACT_VALUE}
              title={cell?.label || property.name}
            >
              <PropertyValue
                property={property}
                value={cell?.value}
                label={cell?.label ?? ""}
                targets={cell?.targets}
                missing={cell?.missing}
                schedule={row.schedule}
                timeZone={timeZone}
              />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/**
 * The title-led row a list and a tree share. The title line carries the due
 * phrase at its trailing edge; up to four saved columns follow as an aligned
 * facts band, each a label over its value, and the list's actions and the
 * count disclosure close that line. The whole row is the record's link.
 */
export function RecordSummary({
  spaceId,
  row,
  columns,
  propertyByKey,
  timeZone,
  tone,
  rowClassName,
  contentClassName = "px-3",
  showFacts = true,
  inlineFacts = INLINE_FACTS,
  actions,
}: RecordSummaryProps) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const inline = columns.slice(0, inlineFacts);
  const rest = columns.slice(inlineFacts);
  const hasFacts = showFacts && inline.length > 0;
  const hasRest = hasFacts && rest.length > 0;
  // A label is fixed-width mono, so its name length is the honest weight: a
  // long property keeps its whole name while a short one gives the room back.
  const factColumns = inline
    .map((key) => {
      const name = propertyByKey.get(key)?.name ?? key;
      return `minmax(0, ${Math.max(name.length + 4, 14)}fr)`;
    })
    .join(" ");
  let phrase = "";
  if (row.schedule) {
    phrase =
      row.schedule.status === "done"
        ? "Done"
        : duePhrase(row.schedule.status, row.schedule.days_until_due);
  }

  return (
    <div
      className={cn(
        "group relative flex min-w-0 flex-1 items-start gap-3 transition-colors motion-reduce:transition-none pointer-coarse:min-h-11",
        rowClassName,
        tone ? TONE_SURFACE[tone] : "hover:bg-raised/60",
      )}
    >
      <div className={cn("min-w-0 flex-1", contentClassName)}>
        <div className="flex items-baseline justify-between gap-3">
          <Link
            to={`/s/${spaceId}/o/${row.id}`}
            data-tone={tone ?? undefined}
            className={cn(
              "flex min-w-0 items-center gap-1.5 text-ink",
              "after:absolute after:inset-0 after:z-0 after:content-['']",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            )}
          >
            <ThingIcon
              icon={row.icon}
              name={row.title}
              size="md"
              className="shrink-0"
            />
            <span
              title={row.title}
              className="truncate text-[15px] font-medium leading-snug group-hover:underline group-hover:underline-offset-2"
            >
              {row.title}
            </span>
          </Link>
          {phrase ? (
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-mono text-[11px] tnum",
                dueTone(row.schedule?.status),
              )}
            >
              <span aria-hidden className="size-1.5 rounded-full bg-current" />
              {phrase}
            </span>
          ) : null}
        </div>

        {hasFacts ? (
          <div className="mt-2 flex items-end gap-3">
            <dl
              className="grid min-w-0 flex-1 gap-x-5"
              style={{ gridTemplateColumns: factColumns }}
            >
              {inline.map((key) => {
                const property = propertyByKey.get(key);
                const cell = row.values[key];
                if (!property) {
                  return (
                    <div key={key} className="min-w-0">
                      <dt
                        className={FACT_LABEL}
                        title="This property no longer exists."
                      >
                        {key}
                      </dt>
                    </div>
                  );
                }
                return (
                  <div key={key} className="min-w-0">
                    <dt className={FACT_LABEL} title={property.name}>
                      {property.name}
                    </dt>
                    <dd
                      className={FACT_VALUE}
                      title={cell?.label || property.name}
                    >
                      <PropertyValue
                        property={property}
                        value={cell?.value}
                        label={cell?.label ?? ""}
                        targets={cell?.targets}
                        missing={cell?.missing}
                        schedule={row.schedule}
                        timeZone={timeZone}
                      />
                    </dd>
                  </div>
                );
              })}
            </dl>
            {hasRest || actions ? (
              <div className="relative z-10 flex shrink-0 items-center gap-1">
                {hasRest ? (
                  <Button
                    type="button"
                    variant="quiet"
                    aria-expanded={expanded}
                    aria-controls={expanded ? detailsId : undefined}
                    aria-label={
                      expanded
                        ? "Show fewer fields"
                        : `Show ${rest.length} more field${rest.length === 1 ? "" : "s"}`
                    }
                    onClick={() => setExpanded((current) => !current)}
                    title={
                      expanded
                        ? "Show fewer fields"
                        : `Show ${rest.length} more field${rest.length === 1 ? "" : "s"}`
                    }
                    className="tnum min-h-8 gap-1 px-2 pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:px-2.5"
                  >
                    <ChevronDown
                      aria-hidden
                      size={14}
                      className={cn("transition-transform motion-reduce:transition-none", expanded && "rotate-180")}
                    />
                    <span className="font-mono text-[11px] text-current">
                      {rest.length}
                    </span>
                  </Button>
                ) : null}
                {actions}
              </div>
            ) : null}
          </div>
        ) : null}

        {expanded && hasRest ? (
          <div id={detailsId} className="mt-2 border-t rule pt-2">
            <RecordFacts
              columns={rest}
              propertyByKey={propertyByKey}
              row={row}
              timeZone={timeZone}
              minWidth="11rem"
            />
          </div>
        ) : null}
      </div>

      {!hasFacts && actions ? (
        <div className="relative z-10 flex shrink-0 items-center self-start pr-3">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
