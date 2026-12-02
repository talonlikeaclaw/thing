import { ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";

import type { ObjectSummary, PropertyDef, ViewDef } from "@/api/types";
import { PropertyValue } from "@/components/property-cell";
import { ThingIcon } from "@/components/thing-icon";
import { Button, focusRing } from "@/components/ui/controls";
import { TONE_SURFACE } from "@/components/views/tone";
import { cn } from "@/lib/cn";
import { useCompactWidth } from "@/lib/media";
import { rowTone, treeRows } from "@/lib/views";

interface TreeViewProps {
  spaceId: string;
  typeKey: string;
  timeZone?: string;
  view: ViewDef;
  rows: ObjectSummary[];
  properties: PropertyDef[];
  canEdit: boolean;
  onOpenSettings: () => void;
}

/** One indentation step; every level costs the same width. */
const INDENT = 18;

/**
 * A tree: each record under the parent its single self-relation names, with
 * disclosure chevrons for the rows that have children. A parent outside the
 * read makes a root, and a parent cycle is lifted to the roots rather than
 * hiding its members.
 */
export function TreeView({
  spaceId,
  typeKey,
  timeZone,
  view,
  rows,
  properties,
  canEdit,
  onOpenSettings,
}: TreeViewProps) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const compact = useCompactWidth();
  const propertyByKey = new Map(properties.map((property) => [property.key, property]));
  const parent = view.parent_property
    ? propertyByKey.get(view.parent_property)
    : undefined;
  const validParent =
    parent?.format === "relation" &&
    parent.multi !== true &&
    parent.target_type === typeKey;
  const tree = useMemo(
    () =>
      validParent && parent ? treeRows(rows, parent.key) : [],
    [parent, rows, validParent],
  );

  if (!parent || !validParent) {
    return (
      <div className="mt-6 grid max-w-[52ch] gap-3 border-t rule pt-4">
        <p className="text-muted">
          {parent ? (
            <>
              The saved parent relation{" "}
              <span className="font-mono">{parent.key}</span> is not a single relation
              to this same type.
            </>
          ) : view.parent_property ? (
            <>
              The saved parent relation{" "}
              <span className="font-mono">{view.parent_property}</span> no longer
              exists.
            </>
          ) : (
            "This tree needs a single relation to this same type to parent records."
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
            Ask an editor to choose a parent relation in View settings.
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

  // A collapsed row keeps its place; its descendants step out of the list.
  // Marking each skipped row hidden carries the collapse down the whole branch.
  const hidden = new Set<string>();
  const visible = tree.filter((node) => {
    if (node.parentId !== null && hidden.has(node.parentId)) {
      hidden.add(node.row.id);
      return false;
    }
    if (collapsed.has(node.row.id)) {
      hidden.add(node.row.id);
    }
    return true;
  });

  const columns = view.columns.filter((key) => key !== "title");

  function toggle(id: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  return (
    <ul
      aria-label="Records"
      className="mt-6 overflow-hidden rounded-[16px] border border-line bg-surface"
    >
      {visible.map((node) => {
        const row = node.row;
        const tone = rowTone(view, row, properties);
        const open = !collapsed.has(row.id);
        return (
          <li
            key={row.id}
            data-depth={node.depth}
            className="border-b rule last:border-b-0"
          >
            <div
              className={cn(
                "flex min-h-11 min-w-0 items-stretch transition-colors pointer-coarse:min-h-12",
                tone ? TONE_SURFACE[tone] : "hover:bg-raised/60",
              )}
              style={{ paddingLeft: `${node.depth * INDENT}px` }}
            >
              {node.hasChildren ? (
                <button
                  type="button"
                  aria-label={`${open ? "Collapse" : "Expand"} ${row.title}`}
                  aria-expanded={open}
                  onClick={() => toggle(row.id)}
                  className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full text-faint transition-colors hover:bg-raised/70 hover:text-ink pointer-coarse:size-11",
                    focusRing,
                  )}
                >
                  <ChevronRight
                    aria-hidden
                    size={15}
                    className={cn("transition-transform", open && "rotate-90")}
                  />
                </button>
              ) : (
                <span
                  aria-hidden
                  className="size-8 shrink-0 pointer-coarse:size-11"
                />
              )}

              <Link
                to={`/s/${spaceId}/o/${row.id}`}
                data-tone={tone ?? undefined}
                className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1 py-2 pr-3"
              >
                <span
                  className={cn(
                    "flex min-w-0 items-baseline gap-1.5",
                    compact ? "flex-1" : "max-w-[55%] shrink-0",
                  )}
                >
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

                {!compact && columns.length > 0 ? (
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
            </div>
          </li>
        );
      })}
    </ul>
  );
}
