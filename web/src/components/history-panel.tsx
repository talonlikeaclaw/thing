import { ChevronRight, History } from "lucide-react";
import { useState } from "react";

import { useHistory } from "@/api/queries";
import type { PropertyDef, Revision, RevisionAction } from "@/api/types";
import { MarkdownView } from "@/components/markdown-view";
import { Button, FormError } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { formatDateTime, formatDay, readError } from "@/lib/display";
import { formatMoment, revisionDiff } from "@/lib/history";
import { valueLabel } from "@/lib/format";

interface HistoryPanelProps {
  spaceId: string;
  objectId: string;
  properties: PropertyDef[];
  /** Resolves a writer's UUID to a name; falls back to the short id. */
  memberName: (userId: string) => string;
  /** The space's calendar zone for revision timestamps. */
  timeZone?: string;
}

/** A revision's identity: its number and the moment it was written. */
function keyOf(revision: Revision): string {
  return `${revision.rev}:${revision.at}`;
}

const ACTION_LABELS: Record<RevisionAction, string> = {
  create: "created",
  update: "saved",
  delete: "trashed",
  restore: "restored",
  complete: "completed",
};

/**
 * One record's history: every line, newest first, with the selected write
 * diffed against the snapshot before it. Read-only by design in M1.
 */
export function HistoryPanel({
  spaceId,
  objectId,
  properties,
  memberName,
  timeZone,
}: HistoryPanelProps) {
  const history = useHistory(spaceId, objectId);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const revisions = [...(history.data ?? [])].reverse();
  // Anchor a chosen line to its identity, so a later write does not slide the
  // selection onto a different revision. Without a choice, the newest is shown.
  const found = selectedKey === null ? -1 : revisions.findIndex((r) => keyOf(r) === selectedKey);
  const at = found >= 0 ? found : 0;
  const current = revisions[at];
  const previous = revisions[at + 1];
  const propertyByKey = new Map(properties.map((property) => [property.key, property]));
  const rows = current ? revisionDiff(current, previous) : [];

  return (
    <section aria-label="History" className="mt-6 rounded-[16px] bg-inset p-3.5 sm:p-4">
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-x-3 gap-y-1 pointer-fine:min-h-8 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-center gap-1.5">
            <ChevronRight
              aria-hidden
              size={12}
              className="shrink-0 text-muted motion-safe:transition-transform group-open:rotate-90"
            />
            <History aria-hidden size={13} strokeWidth={1.5} className="text-muted" />
            <span className="label">History</span>
            <span className="sr-only">, </span>
            <span className="label tnum">
              {history.data
                ? `${revisions.length} ${revisions.length === 1 ? "revision" : "revisions"}`
                : "reading"}
            </span>
          </span>
          {current ? (
            <span className="min-w-0 truncate font-mono text-[length:var(--text-small)] text-faint tnum">
              rev {current.rev} · {ACTION_LABELS[current.action]} ·{" "}
              {formatMoment(current.at, timeZone)} · {memberName(current.by)}
            </span>
          ) : null}
        </summary>

        <div className="mt-3">
      {history.isError ? (
        <div className="mt-3 grid max-w-[52ch] gap-3">
          <FormError message={readError(history.error)} />
          <Button variant="ghost" className="w-fit" onClick={() => void history.refetch()}>
            Retry
          </Button>
        </div>
      ) : history.isPending ? (
        <p className="mt-3 text-[13px] text-muted">Reading the history…</p>
      ) : revisions.length === 0 ? (
        <p className="mt-3 text-[13px] text-muted">No revisions yet.</p>
      ) : current ? (
        <div className="mt-2 grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
          <ol className="grid max-h-[24rem] content-start gap-1.5 overflow-auto overscroll-contain">
            {revisions.map((revision, index) => {
              const active = index === at;
              return (
                <li key={`${revision.rev}:${revision.at}:${index}`} className="rounded-[12px] bg-surface">
                  <button
                    type="button"
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "grid w-full grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-2 rounded-[12px] px-2.5 py-2 text-left transition-colors hover:bg-raised hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent pointer-coarse:min-h-11",
                      active ? "text-accent" : "text-ink",
                    )}
                    onClick={() => setSelectedKey(keyOf(revision))}
                  >
                    <span className="font-mono text-[11px] tnum">rev {revision.rev}</span>
                    <span className="min-w-0">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="text-[13px]">{ACTION_LABELS[revision.action]}</span>
                        <span className="font-mono text-[11px] text-faint">
                          {formatMoment(revision.at, timeZone)}
                        </span>
                      </span>
                      <span className="block text-data text-muted">
                        {memberName(revision.by)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <div className="min-w-0 rounded-[12px] bg-surface p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="label">
                Revision {current.rev} · {ACTION_LABELS[current.action]}
              </span>
              <span className="font-mono text-[11px] text-faint">
                {formatMoment(current.at, timeZone)} · {memberName(current.by)}
              </span>
            </div>

            <div className="mt-2">
              <div className="hidden gap-4 px-2 py-1 sm:grid sm:grid-cols-[10rem_minmax(0,1fr)]">
                <span className="label">Property</span>
                <div className="grid grid-cols-2 gap-3">
                  <span className="label">Before</span>
                  <span className="label">After</span>
                </div>
              </div>
              {rows.map((row) => {
                const property = propertyByKey.get(row.key);
                return (
                  <div
                    key={row.key}
                    className="grid gap-1 rounded-[10px] px-2 py-2 odd:bg-raised/25 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4"
                  >
                    <div>
                      <span className="block text-[13px]">
                        {row.key === "title"
                          ? "Title"
                          : row.key === "icon"
                            ? "Icon"
                            : (property?.name ?? row.key)}
                      </span>
                      <span className="font-mono text-[11px] text-faint">{row.key}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <DiffValue
                        marker="−"
                        value={row.before}
                        field={row.key}
                        property={property}
                        timeZone={timeZone}
                      />
                      <DiffValue
                        marker="+"
                        value={row.after}
                        field={row.key}
                        property={property}
                        timeZone={timeZone}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {current.body !== undefined ? (
              <div className="mt-4">
                <span className="label">Body at this revision</span>
                <div className="mt-1 max-h-[18rem] overflow-auto overscroll-contain rounded-full border border-line-interactive/70 bg-raised/40 px-3">
                  <MarkdownView text={current.body} spaceId={spaceId} />
                </div>
              </div>
            ) : rows.length === 0 ? (
              <p className="mt-3 text-[13px] text-muted">
                No content changed; this line records the {current.action}.
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
        </div>
      </details>
    </section>
  );
}

function DiffValue({
  marker,
  value,
  field,
  property,
  timeZone,
}: {
  marker: "−" | "+";
  value: unknown;
  field: string;
  property: PropertyDef | undefined;
  timeZone?: string;
}) {
  if (field === "icon") {
    return (
      <span
        className={cn(
          "flex items-baseline gap-1.5 text-[13px]",
          marker === "+" ? "text-ink" : "text-muted",
        )}
      >
        <span aria-hidden className="font-mono text-[11px]">
          {marker}
        </span>
        {typeof value === "string" && value ? (
          <span className="text-[16px] leading-none">{value}</span>
        ) : (
          <span className="text-faint">none</span>
        )}
      </span>
    );
  }

  if (value === null || value === undefined) {
    return (
      <span className="flex items-baseline gap-1.5 text-[13px] text-faint">
        <span aria-hidden className="font-mono text-[11px]">
          {marker}
        </span>
        —
      </span>
    );
  }
  const text =
    property?.format === "date" && typeof value === "string"
      ? formatDay(value)
      : property?.format === "datetime" && typeof value === "string"
        ? formatDateTime(value, timeZone)
        : field === "title" || !property
          ? valueLabel("text", value, undefined)
          : valueLabel(property.format, value, property);
  return (
    <span
      className={cn(
        "flex min-w-0 items-baseline gap-1.5 text-[13px]",
        marker === "+" ? "text-ink" : "text-muted",
        property?.format === "relation" && "font-mono text-data",
        (property?.format === "number" ||
          property?.format === "date" ||
          property?.format === "datetime") &&
          "tnum",
      )}
    >
      <span className="sr-only">{marker === "+" ? "After" : "Before"}: </span>
      <span aria-hidden className="font-mono text-[11px] text-faint">
        {marker}
      </span>
      <span className="truncate" title={text}>
        {text}
      </span>
    </span>
  );
}
