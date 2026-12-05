import { Check } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { useDeleteView, useSetDefaultView, useUpdateView } from "@/api/queries";
import type { PropertyDef, TypeDef, ViewDef } from "@/api/types";
import { ThumbRow } from "@/components/handedness";
import { Button, SelectField, TextField } from "@/components/ui/controls";
import { useToast } from "@/components/ui/toast";
import { ColumnPanel } from "@/components/views/column-panel";
import { MeasureEditor } from "@/components/views/measure-editor";
import { RulesEditor } from "@/components/views/rules-editor";
import { readError } from "@/lib/display";
import { keyFromName } from "@/lib/schema";
import { isCoverFormat, MAX_PINNED } from "@/lib/views";

interface ViewSettingsProps {
  spaceId: string;
  type: TypeDef;
  view: ViewDef;
  properties: PropertyDef[];
  /** The space zone's today, for a rule's date shortcuts. */
  today: string;
  /** Opens the add-property dialog shared with the type page. */
  onAddProperty: () => void;
  onClose: () => void;
  onDeleted: (nextViewKey: string) => void;
}

/** One block of the panel: a heading, a sentence of context, the control. */
function Block({
  title,
  blurb,
  action,
  children,
}: {
  title?: string;
  blurb?: string;
  /** The block's state or its one action, on the heading's line. */
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="grid gap-2 rounded-[16px] border border-line bg-surface p-3.5">
      {title ? (
        <ThumbRow className="items-start gap-3">
          <div className="min-w-0 flex-1">
            <h4 className="text-[13px] font-medium text-ink">{title}</h4>
            {blurb ? (
              <p className="mt-0.5 text-data leading-[1.5] text-muted">{blurb}</p>
            ) : null}
          </div>
          {action ?? null}
        </ThumbRow>
      ) : null}
      {children}
    </section>
  );
}

/**
 * The General panel of the one View sheet: the view's name, its default, its
 * columns and the summary band, the kind's own controls, and its deletion.
 * Every write lands as it is made, so there is no Save; the sheet's footer
 * says so once.
 */
export function ViewSettings({
  spaceId,
  type,
  view,
  properties,
  today,
  onAddProperty,
  onClose,
  onDeleted,
}: ViewSettingsProps) {
  const update = useUpdateView(spaceId, type.key, view.key);
  const remove = useDeleteView(spaceId, type.key);
  const makeDefault = useSetDefaultView(spaceId, type.key);
  const toast = useToast();
  const [name, setName] = useState(view.name);
  const [confirming, setConfirming] = useState(false);
  // A refused view write toasts once; the panel keeps its controls in place.
  const failure = update.error ?? makeDefault.error ?? remove.error;
  const reported = useRef<unknown>(null);
  useEffect(() => {
    if (failure && failure !== reported.current) {
      reported.current = failure;
      toast.showToast(readError(failure), "danger");
    }
  }, [failure, toast]);

  const isDefault = view.key === type.default_view;
  const canDelete = type.views.length > 1;
  const nameDirty = name.trim() !== view.name && name.trim() !== "";
  const selectProperties = properties.filter((property) => property.format === "select");
  const dateProperties = properties.filter((property) => property.format === "date");
  const coverProperties = properties.filter((property) => isCoverFormat(property.format));
  const groupsRows =
    view.kind === "board" || view.kind === "table" || view.kind === "list";
  const groupMissing =
    groupsRows &&
    view.group_by !== undefined &&
    !properties.some((property) => property.key === view.group_by);
  const dateMissing =
    view.kind === "calendar" &&
    view.date_property !== undefined &&
    !properties.some((property) => property.key === view.date_property);
  const coverProperty = properties.find((property) => property.key === view.cover);
  const coverMissing =
    view.kind === "gallery" &&
    view.cover !== undefined &&
    (coverProperty === undefined || !isCoverFormat(coverProperty.format));
  const parentProperties = properties.filter(
    (property) =>
      property.format === "relation" &&
      !property.multi &&
      property.target_type === type.key,
  );
  const rowProperty = properties.find((property) => property.key === view.row_property);
  const rowProblem =
    view.kind === "pivot" &&
    view.row_property !== undefined &&
    rowProperty?.format !== "select";
  const columnProperty = properties.find(
    (property) => property.key === view.column_property,
  );
  const columnProblem =
    view.kind === "pivot" &&
    view.column_property !== undefined &&
    columnProperty?.format !== "select";
  const measureProperty =
    view.metric && view.metric.property !== "title"
      ? properties.find((property) => property.key === view.metric?.property)
      : undefined;
  const measureProblem =
    view.kind === "pivot" &&
    view.metric !== undefined &&
    view.metric.property !== "title" &&
    measureProperty === undefined;
  const parentProblem =
    view.kind === "tree" &&
    view.parent_property !== undefined &&
    !parentProperties.some((property) => property.key === view.parent_property);
  const timelineDateProperty = properties.find(
    (property) => property.key === view.date_property,
  );
  const timelineDateProblem =
    view.kind === "timeline" &&
    view.date_property !== undefined &&
    timelineDateProperty?.format !== "date";
  const endDateProblem =
    view.kind === "timeline" &&
    view.end_date_property !== undefined &&
    !dateProperties.some((property) => property.key === view.end_date_property);
  const laneProblem =
    view.kind === "timeline" &&
    view.group_by !== undefined &&
    !selectProperties.some((property) => property.key === view.group_by);

  useEffect(() => {
    setName(view.name);
    setConfirming(false);
  }, [view.key, view.name]);

  function rename(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nameDirty) {
      return;
    }
    update.mutate({ name: name.trim() });
  }

  function destroy() {
    remove.mutate(view.key, {
      onSuccess: (detail) => {
        onDeleted(detail.default_view);
        onClose();
      },
    });
  }

  return (
    <section aria-label="View details" className="grid gap-4">
      <Block>
        <form onSubmit={rename} aria-label="Rename view">
          <ThumbRow className="items-end gap-2">
            <div className="min-w-0 flex-1">
              <TextField
                label="Name"
                name={`${type.key}-${view.key}-name`}
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              {view.key !== keyFromName(view.name) ? (
                <p className="mt-1 font-mono text-[11px] text-faint">Key: {view.key}</p>
              ) : null}
            </div>
            <Button
              type="submit"
              variant="ghost"
              className="min-h-10 shrink-0 px-3 text-[13px] pointer-coarse:min-h-11"
              disabled={!nameDirty || update.isPending}
            >
              {update.isPending ? "Renaming…" : "Rename"}
            </Button>
          </ThumbRow>
        </form>
      </Block>

      <Block
        title="Default view"
        blurb="The view this type opens on."
        action={
          isDefault ? (
            <span className="label flex shrink-0 items-center gap-1 text-accent">
              <Check aria-hidden size={12} />
              Default
            </span>
          ) : (
            <Button
              type="button"
              variant="ghost"
              className="shrink-0 min-h-9 px-3 text-[13px] pointer-coarse:min-h-11"
              disabled={makeDefault.isPending}
              onClick={() => makeDefault.mutate(view.key)}
            >
              {makeDefault.isPending ? "Making default…" : "Make default"}
            </Button>
          )
        }
      />

      {view.columns.length > 0 ? (
        <Block
          title="Columns"
          blurb={
            view.kind === "table"
              ? "What the records show, and the order they read in. With the band on, each column also totals under the records; the number's currency and decimals come from the property."
              : "What the records show, and the order they read in."
          }
          action={
            view.kind === "table" ? (
              <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[13px] text-ink">
                <input
                  type="checkbox"
                  checked={view.footer !== false}
                  disabled={update.isPending}
                  className="h-4 w-4 shrink-0 accent-[var(--color-accent)] pointer-coarse:h-5 pointer-coarse:w-5"
                  onChange={(event) =>
                    update.mutate({ footer: event.target.checked ? null : false })
                  }
                />
                Summary band
              </label>
            ) : undefined
          }
        >
          <ColumnPanel
            spaceId={spaceId}
            typeKey={type.key}
            view={view}
            properties={properties}
            disabled={update.isPending}
            canEdit
            onPatch={(change) => update.mutate(change)}
            onAddProperty={onAddProperty}
          />
        </Block>
      ) : null}

      {view.kind === "table" || view.kind === "list" ? (
        <Block
          title="Rows"
          blurb="Group records under a select's options, and choose how tall each line reads."
        >
          <SelectField
            label="Group by"
            value={view.group_by ?? ""}
            options={[
              { value: "", label: "No grouping" },
              ...selectProperties.map((property) => ({
                value: property.key,
                label: property.name,
              })),
            ]}
            onValueChange={(next) => update.mutate({ group_by: next || null })}
            disabled={update.isPending}
            hint={
              selectProperties.length === 0
                ? "Add a select property in Types & properties first."
                : undefined
            }
          />
          {groupMissing ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved group property <span className="font-mono">{view.group_by}</span>{" "}
              no longer exists. Choose another one here.
            </p>
          ) : null}

          <SelectField
            label="Row height"
            value={view.row_height ?? "regular"}
            options={[
              { value: "compact", label: "Compact" },
              { value: "regular", label: "Regular" },
              { value: "relaxed", label: "Relaxed" },
            ]}
            onValueChange={(next) =>
              update.mutate({
                row_height: next === "regular" ? null : (next as "compact" | "relaxed"),
              })
            }
            disabled={update.isPending}
          />

          {view.kind === "table" ? (
            <SelectField
              label="Pinned columns"
              value={String(view.pinned ?? 0)}
              options={Array.from({ length: MAX_PINNED + 1 }, (_, count) => ({
                value: String(count),
                label:
                  count === 0
                    ? "None"
                    : `${count} ${count === 1 ? "column" : "columns"}`,
              }))}
              onValueChange={(next) => update.mutate({ pinned: Number(next) || null })}
              disabled={update.isPending}
              hint="Pinned columns stay beside the title while the rest scroll sideways."
            />
          ) : null}
        </Block>
      ) : null}

      {view.kind === "table" ||
      view.kind === "board" ||
      view.kind === "gallery" ||
      view.kind === "list" ||
      view.kind === "tree" ? (
        <Block
          title="Rules"
          blurb="Tint records that match a condition. The first matching rule wins."
        >
          <RulesEditor
            spaceId={spaceId}
            type={type}
            properties={properties}
            rules={view.rules ?? []}
            today={today}
            onChange={(rules) => update.mutate({ rules })}
          />
        </Block>
      ) : null}

      {view.kind === "board" ? (
        <Block
          title="Board columns"
          blurb="Each option of this property becomes one column of the board."
        >
          <SelectField
            label="Group by"
            value={view.group_by ?? ""}
            options={[
              { value: "", label: "Choose a select property" },
              ...selectProperties.map((property) => ({
                value: property.key,
                label: property.name,
              })),
            ]}
            onValueChange={(next) => {
              if (next) {
                update.mutate({ group_by: next });
              }
            }}
            disabled={update.isPending}
            hint={
              selectProperties.length === 0
                ? "Add a select property in Types & properties first."
                : undefined
            }
          />
          {groupMissing ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved group property <span className="font-mono">{view.group_by}</span>{" "}
              no longer exists. Choose another one here.
            </p>
          ) : null}
        </Block>
      ) : null}

      {view.kind === "gallery" ? (
        <Block
          title="Gallery covers"
          blurb="The picture or tint each tile leads with; without one, the tile shows the type's icon."
        >
          <SelectField
            label="Cover property"
            value={view.cover ?? ""}
            options={[
              { value: "", label: "No cover (type icon)" },
              ...coverProperties.map((property) => ({
                value: property.key,
                label: property.name,
              })),
            ]}
            onValueChange={(next) => update.mutate({ cover: next || null })}
            disabled={update.isPending}
            hint={
              coverProperties.length === 0
                ? "Add an image, attachment or select property in Types & properties first."
                : undefined
            }
          />
          {coverMissing ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved cover property <span className="font-mono">{view.cover}</span>{" "}
              {coverProperty === undefined
                ? "no longer exists."
                : "cannot be a cover."}{" "}
              Choose another one here.
            </p>
          ) : null}
        </Block>
      ) : null}

      {view.kind === "calendar" ? (
        <Block
          title="Calendar dates"
          blurb="The date property that places a record on a day."
        >
          <SelectField
            label="Date property"
            value={view.date_property ?? ""}
            options={[
              { value: "", label: "Choose a date property" },
              ...dateProperties.map((property) => ({
                value: property.key,
                label: property.name,
              })),
            ]}
            onValueChange={(next) => {
              if (next) {
                update.mutate({ date_property: next });
              }
            }}
            disabled={update.isPending}
            hint={
              dateProperties.length === 0
                ? "Add a date property in Types & properties first."
                : undefined
            }
          />
          {dateMissing ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved date property{" "}
              <span className="font-mono">{view.date_property}</span> no longer exists.
              Choose another one here.
            </p>
          ) : null}
        </Block>
      ) : null}

      {view.kind === "pivot" ? (
        <Block
          title="Pivot grid"
          blurb="The select properties the rows and columns cross, and what each cell prints."
        >
          <SelectField
            label="Rows"
            value={view.row_property ?? ""}
            options={selectProperties.map((property) => ({
              value: property.key,
              label: property.name,
            }))}
            onValueChange={(next) => {
              if (next) {
                update.mutate({ row_property: next });
              }
            }}
            disabled={update.isPending}
            hint={
              selectProperties.length === 0
                ? "Add a select property in Types & properties first."
                : undefined
            }
          />
          {rowProblem ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved row property{" "}
              <span className="font-mono">{view.row_property}</span>{" "}
              {rowProperty ? "is not a select property." : "no longer exists."} Choose
              another one here.
            </p>
          ) : null}
          <SelectField
            label="Columns"
            value={view.column_property ?? ""}
            options={[
              { value: "", label: "No columns (one column)" },
              ...selectProperties.map((property) => ({
                value: property.key,
                label: property.name,
              })),
            ]}
            onValueChange={(next) => update.mutate({ column_property: next || null })}
            disabled={update.isPending}
          />
          {columnProblem ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved column property{" "}
              <span className="font-mono">{view.column_property}</span>{" "}
              {columnProperty ? "is not a select property." : "no longer exists."} The
              pivot reads as one column until you choose another.
            </p>
          ) : null}
          <MeasureEditor
            properties={properties}
            value={view.metric ?? null}
            disabled={update.isPending}
            onChange={(metric) => update.mutate({ metric })}
          />
          {measureProblem ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved measure property{" "}
              <span className="font-mono">{view.metric?.property}</span> no longer
              exists. Cells count the records until you choose another.
            </p>
          ) : null}
        </Block>
      ) : null}

      {view.kind === "tree" ? (
        <Block
          title="Branches"
          blurb="The single relation to this same type that parents each row."
        >
          {parentProperties.length === 0 ? (
            <p className="max-w-[62ch] border-l border-warning pl-3 text-data text-warning">
              A tree needs a single relation to this same type. Add one in Types
              &amp; properties first.
            </p>
          ) : (
            <SelectField
              label="Parent relation"
              value={view.parent_property ?? ""}
              options={parentProperties.map((property) => ({
                value: property.key,
                label: property.name,
              }))}
              onValueChange={(next) => {
                if (next) {
                  update.mutate({ parent_property: next });
                }
              }}
              disabled={update.isPending}
            />
          )}
          {parentProblem ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved parent relation{" "}
              <span className="font-mono">{view.parent_property}</span> no longer names
              a single relation to this type. Choose another one here.
            </p>
          ) : null}
        </Block>
      ) : null}

      {view.kind === "timeline" ? (
        <Block
          title="Timeline dates"
          blurb="The date a bar starts, the date it ends, and the select its lanes group by."
        >
          <SelectField
            label="Date property"
            value={view.date_property ?? ""}
            options={dateProperties.map((property) => ({
              value: property.key,
              label: property.name,
            }))}
            onValueChange={(next) => {
              if (next) {
                update.mutate({ date_property: next });
              }
            }}
            disabled={update.isPending}
            hint={
              dateProperties.length === 0
                ? "Add a date property in Types & properties first."
                : undefined
            }
          />
          {timelineDateProblem ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved date property{" "}
              <span className="font-mono">{view.date_property}</span>{" "}
              {timelineDateProperty ? "is not a date property." : "no longer exists."}{" "}
              Choose another one here.
            </p>
          ) : null}
          <SelectField
            label="End date property"
            value={view.end_date_property ?? ""}
            options={[
              { value: "", label: "No end date (one day)" },
              ...dateProperties.map((property) => ({
                value: property.key,
                label: property.name,
              })),
            ]}
            onValueChange={(next) => update.mutate({ end_date_property: next || null })}
            disabled={update.isPending}
          />
          {endDateProblem ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved end date property{" "}
              <span className="font-mono">{view.end_date_property}</span> no longer
              exists. Bars read as single days until you choose another.
            </p>
          ) : null}
          <SelectField
            label="Lanes"
            value={view.group_by ?? ""}
            options={[
              { value: "", label: "No lanes" },
              ...selectProperties.map((property) => ({
                value: property.key,
                label: property.name,
              })),
            ]}
            onValueChange={(next) => update.mutate({ group_by: next || null })}
            disabled={update.isPending}
          />
          {laneProblem ? (
            <p className="border-l border-warning pl-3 text-data text-warning">
              The saved lane property <span className="font-mono">{view.group_by}</span>{" "}
              no longer exists. Choose another one here.
            </p>
          ) : null}
        </Block>
      ) : null}

      <Block>
        <div className="grid gap-2">
          <div>
            <h4 className="text-[13px] font-medium text-ink">Delete view</h4>
            <p className="mt-0.5 text-data leading-[1.5] text-muted">
              {canDelete
                ? "The view goes; the records it showed stay where they are."
                : "A type needs at least one view. Create another before deleting this one."}
            </p>
          </div>
          {!canDelete ? null : confirming ? (
            <div className="grid gap-2">
              <p className="text-[13px] text-ink">
                Delete “{view.name}”? This cannot be undone.
              </p>
              <ThumbRow className="flex-wrap items-center gap-3 lg:justify-start">
                <Button
                  type="button"
                  variant="destructive"
                  className="min-h-9 px-3 text-[13px] pointer-coarse:min-h-11"
                  disabled={remove.isPending}
                  onClick={destroy}
                >
                  {remove.isPending ? "Deleting…" : "Delete view"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-9 px-3 text-[13px] pointer-coarse:min-h-11"
                  onClick={() => setConfirming(false)}
                >
                  Keep view
                </Button>
              </ThumbRow>
            </div>
          ) : (
            <Button
              type="button"
              variant="destructive"
              className="w-fit min-h-9 px-3 text-[13px] pointer-coarse:min-h-11"
              onClick={() => setConfirming(true)}
            >
              Delete view
            </Button>
          )}
        </div>
      </Block>

    </section>
  );
}
