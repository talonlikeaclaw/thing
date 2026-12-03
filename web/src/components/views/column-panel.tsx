import { Menu } from "@base-ui/react/menu";
import {
  Link2,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Sigma,
  SquareFunction,
  X,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";

import type {
  PropertyDef,
  PropertyFormat,
  SummaryKind,
  UpdateView,
  ViewDef,
} from "@/api/types";
import { useThumbHandedness } from "@/components/handedness";
import { PropertyEditorSheet } from "@/components/schema/property-editor";
import { PromoteColumnDialog } from "@/components/schema/promote-column";
import { SmallButton } from "@/components/schema/small-button";
import { Button } from "@/components/ui/controls";
import { FormatChip } from "@/components/ui/page";
import { PositionMenu } from "@/components/ui/position-menu";
import { summaryChoices, summaryFixedLabel } from "@/lib/aggregate";
import { useCoarsePointer, useCompactWidth } from "@/lib/media";
import { searchProperties } from "@/lib/property-search";
import { promotionBlocker } from "@/lib/promotion";
import { isScheduleKey } from "@/lib/schedule";
import { computeKindLabel, formatLabel } from "@/lib/schema";
import {
  footerHiddenWith,
  footerSummaryWith,
  moveViewColumnTo,
  withColumn,
  withoutColumn,
} from "@/lib/views";

interface ColumnPanelProps {
  spaceId: string;
  /** The type whose view this panel edits. */
  typeKey: string;
  view: ViewDef;
  properties: PropertyDef[];
  disabled: boolean;
  /** Whether the reader may open the property editor the rows point at. */
  canEdit: boolean;
  onPatch: (change: UpdateView) => void;
  /** Opens the add-property dialog shared with the table header. */
  onAddProperty: () => void;
}

const ICON_BUTTON =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-faint transition-colors hover:bg-raised hover:text-ink pointer-coarse:size-11";

/** A shown column's band control: the track it sits in decides its width. */
const SUMMARY_SELECT =
  "h-8 min-w-0 flex-1 rounded-[10px] border border-line-interactive/70 bg-raised/40 px-2 text-data text-ink transition-colors hover:border-line-strong focus:border-accent disabled:opacity-50 pointer-coarse:h-11 pointer-coarse:text-[14px]";

/** A shown column, resolved to the property that names it. */
type ShownColumn = Pick<PropertyDef, "key" | "name" | "format" | "compute">;

/** The row menu's one item shape, so its actions line up at the same height. */
const ROW_MENU_ITEM =
  "flex min-h-9 w-full items-center gap-2 rounded-[10px] px-3 text-left text-ink transition-colors hover:bg-raised pointer-coarse:min-h-11";

/**
 * The format marker of a column row. A wide sheet spells the format out — with
 * the calculated kind ahead of it — and a phone keeps the kind as its glyph and
 * the format word, so a long name never has to shrink to an ellipsis to fit it.
 */
function ColumnChip({
  format,
  computed,
}: {
  format: PropertyFormat;
  computed?: string | null;
}) {
  const word = formatLabel(format);
  const ComputeGlyph = computed === "Summary" ? Sigma : SquareFunction;
  return (
    <FormatChip
      title={computed ? `${computed} · ${word}` : word}
      className="border-accent/40 bg-accent-wash text-accent-on-wash"
    >
      {computed ? (
        <>
          <span className="hidden sm:inline">{computed} · </span>
          <ComputeGlyph
            aria-hidden
            size={11}
            strokeWidth={1.75}
            className="mr-1 sm:hidden"
          />
        </>
      ) : null}
      {word}
    </FormatChip>
  );
}

/**
 * A row's identity cell: the column's name and, on a phone, the format chip the
 * wide layout gives its own track. The name truncates; the chip keeps its width.
 */
function ColumnName({
  name,
  accent = false,
  chip,
}: {
  name: string;
  accent?: boolean;
  chip?: ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2 [grid-area:name]">
      <span
        className={`min-w-0 truncate text-[14px] leading-snug${accent ? " text-accent" : ""}`}
      >
        {name}
      </span>
      {chip ? <span className="shrink-0">{chip}</span> : null}
    </span>
  );
}

/**
 * One column's band control in the row itself: Off, then the measures the
 * column's format can print, with the format's default first.
 */
function SummarySelect({
  column,
  title = false,
  value,
  disabled,
  compact = false,
  onChange,
}: {
  column: Pick<ShownColumn, "key" | "name" | "format">;
  title?: boolean;
  value: string;
  disabled?: boolean;
  /** A phone stacks the control on its own line, so it names itself there. */
  compact?: boolean;
  onChange: (next: SummaryKind | "" | "off") => void;
}) {
  const choices = summaryChoices(column.format, title);
  const fixed = title ? "Row count" : summaryFixedLabel(column.format);
  const options = [
    { value: "off", label: "Off" },
    ...(choices.length > 0
      ? choices
      : [{ value: "", label: fixed ?? "Summary" }]),
  ];
  return (
    <span className="flex min-w-0 items-center gap-2 [grid-area:summ]">
      {compact ? (
        <span aria-hidden className="label shrink-0">
          Summary
        </span>
      ) : null}
      <select
        aria-label={`Summary for ${column.name}`}
        title={`Summary for ${column.name}`}
        value={value}
        disabled={disabled}
        className={SUMMARY_SELECT}
        onChange={(event) => onChange(event.target.value as SummaryKind | "" | "off")}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}

/** The wide list's heading row: the labels each column of the grid answers to. */
function ColumnsHead({ summarising }: { summarising: boolean }) {
  return (
    <div className="columns-table-head mt-2">
      <span className="label [grid-area:name]">Column</span>
      <span className="label [grid-area:type]">Type</span>
      {summarising ? <span className="label [grid-area:summ]">Summary</span> : null}
      <span className="label text-center [grid-area:acts]">Actions</span>
    </div>
  );
}
/**
 * Where a generated column's edit action goes: a schedule key has no property
 * to edit, so it opens the type's scheduling block, which is where its label
 * and its switch live.
 */
function scheduleHref(spaceId: string, typeKey: string): string {
  return `/s/${spaceId}/schema?type=${encodeURIComponent(typeKey)}#type-schedule`;
}

/**
 * Column visibility and order for one view, and — for a table with its band on —
 * the summary each column prints there. Every change writes immediately. One
 * search field narrows the shown and the hidden list together, and a column's
 * position is a menu of slots: moving it three places right is one write and
 * one tap, not three taps at a control that moves under the finger.
 */
export function ColumnPanel({
  spaceId,
  typeKey,
  view,
  properties,
  disabled,
  canEdit,
  onPatch,
  onAddProperty,
}: ColumnPanelProps) {
  const coarse = useCoarsePointer();
  const compact = useCompactWidth();
  const [query, setQuery] = useState("");
  const [promoteKey, setPromoteKey] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const shownColumns = useMemo<ShownColumn[]>(() => {
    const propertyByKey = new Map(properties.map((property) => [property.key, property]));
    return view.columns
      .filter((key) => key !== "title")
      .map((key) => {
        const property = propertyByKey.get(key);
        return property
          ? {
              key: property.key,
              name: property.name,
              format: property.format,
              compute: property.compute,
            }
          : { key, name: key, format: "text" as PropertyFormat };
      });
  }, [view.columns, properties]);
  const hidden = useMemo(
    () => properties.filter((property) => !view.columns.includes(property.key)),
    [properties, view.columns],
  );
  // A table's band totals each shown column; the select on a row owns both
  // its off state and the measure it prints.
  const summarising = view.kind === "table" && view.footer !== false;
  const hiddenSummaries = view.footer_hidden ?? [];
  const summaryValue = (key: string) =>
    hiddenSummaries.includes(key) ? "off" : (view.footer_summary?.[key] ?? "");
  const shownMatches = searchProperties(shownColumns, query);
  const hiddenMatches = searchProperties(hidden, query);
  const total = shownColumns.length + hidden.length;
  const matched = shownMatches.length + hiddenMatches.length;
  const last = Math.max(1, view.columns.length - 1);
  const promoteProperty = promoteKey
    ? properties.find((property) => property.key === promoteKey)
    : undefined;
  const editingProperty = editingKey
    ? properties.find((property) => property.key === editingKey)
    : undefined;

  function moveTo(key: string, index: number) {
    const columns = moveViewColumnTo(view, key, index);
    onPatch({ columns, widths: { ...view.widths } });
  }

  function hide(key: string) {
    onPatch(withoutColumn(view, key));
  }

  function show(key: string) {
    onPatch(withColumn(view, key, true));
  }

  /** One band write: the off state and the measure move in one patch. */
  function setSummary(key: string, next: SummaryKind | "" | "off") {
    const off = next === "off";
    const change: UpdateView = {};
    if (off !== hiddenSummaries.includes(key)) {
      change.footer_hidden = footerHiddenWith(view, key, !off);
    }
    if (!off) {
      change.footer_summary = footerSummaryWith(view, key, next);
    }
    onPatch(change);
  }

  return (
    <section
      aria-label="Columns"
      className="columns-table"
      data-layout={compact ? "compact" : "wide"}
      data-summary={summarising ? "on" : "off"}
    >
      <div className="flex items-center gap-2 border-b rule px-1 pb-2">
        <Search aria-hidden size={13} className="shrink-0 text-faint" />
        <input
          type="search"
          value={query}
          aria-label="Search properties"
          placeholder="Search properties."
          onChange={(event) => setQuery(event.target.value)}
          className="h-9 min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-faint pointer-coarse:h-11 pointer-coarse:text-base max-sm:h-11 max-sm:text-base"
        />
        {total > 0 ? (
          <span className="tnum shrink-0 font-mono text-[11px] text-faint">
            {matched} of {total}
          </span>
        ) : null}
      </div>

      <Button
        type="button"
        variant="ghost"
        className="mt-2 min-h-9 w-full justify-start px-2 text-data pointer-coarse:min-h-11"
        disabled={disabled}
        onClick={onAddProperty}
      >
        <Plus aria-hidden size={14} />
        New property
      </Button>

      <div className="columns-body">
      {compact ? null : <ColumnsHead summarising={summarising} />}
      <ul className="mt-1">
        <li className="border-b rule py-1.5">
          <ColumnName
            name="Title"
            chip={compact ? <ColumnChip format="text" /> : undefined}
          />
          {compact ? null : (
            <span className="[grid-area:type]">
              <ColumnChip format="text" />
            </span>
          )}
          {summarising ? (
            <SummarySelect
              column={{ key: "title", name: "Title", format: "text" }}
              title
              compact={compact}
              value={summaryValue("title")}
              disabled={disabled}
              onChange={(next) => setSummary("title", next)}
            />
          ) : null}
          <span
            title="The Title column always comes first"
            className="inline-flex size-9 shrink-0 items-center justify-center text-faint pointer-coarse:size-11 [grid-area:pos]"
          >
            <Lock aria-hidden size={13} />
            <span className="sr-only">Title is fixed first</span>
          </span>
        </li>
        {shownMatches.map((column) => {
          const index = view.columns.indexOf(column.key);
          return (
            <li key={column.key} className="border-b rule py-1.5">
              <ColumnName
                name={column.name}
                accent
                chip={
                  compact ? (
                    <ColumnChip
                      format={column.format}
                      computed={computeKindLabel(column)}
                    />
                  ) : undefined
                }
              />
              {compact ? null : (
                <span className="[grid-area:type]">
                  <ColumnChip
                    format={column.format}
                    computed={computeKindLabel(column)}
                  />
                </span>
              )}
              {summarising ? (
                <SummarySelect
                  column={column}
                  compact={compact}
                  value={summaryValue(column.key)}
                  disabled={disabled}
                  onChange={(next) => setSummary(column.key, next)}
                />
              ) : null}
              <span className="[grid-area:more]">
                <RowActions
                  spaceId={spaceId}
                  typeKey={typeKey}
                  property={column}
                  disabled={disabled}
                  onEdit={() => setEditingKey(column.key)}
                  onPromote={() => setPromoteKey(column.key)}
                />
              </span>
              <span className="[grid-area:hide]">
                <SmallButton
                  label={`Hide ${column.name}`}
                  disabled={disabled}
                  onClick={() => hide(column.key)}
                >
                  <X aria-hidden size={15} />
                </SmallButton>
              </span>
              <span className="[grid-area:pos]">
                <PositionMenu
                  name={column.name}
                  index={index}
                  count={last}
                  disabled={disabled}
                  onMove={(position) => moveTo(column.key, position)}
                />
              </span>
            </li>
          );
        })}
      </ul>

      <span className="label mt-3 block">Hidden</span>
      {hidden.length === 0 ? (
        <p className="mt-2 text-[13px] text-muted">Every property is a column.</p>
      ) : hiddenMatches.length === 0 ? (
        <p className="mt-2 text-[13px] text-muted">
          No hidden property matches “{query.trim()}”.
        </p>
      ) : (
        <ul className="mt-1">
          {hiddenMatches.map((property) => (
            <li key={property.key} className="border-b rule py-1.5">
              <ColumnName
                name={property.name}
                chip={
                  compact ? (
                    <ColumnChip
                      format={property.format}
                      computed={computeKindLabel(property)}
                    />
                  ) : undefined
                }
              />
              {compact ? null : (
                <span className="[grid-area:type]">
                  <ColumnChip
                    format={property.format}
                    computed={computeKindLabel(property)}
                  />
                </span>
              )}
              {isScheduleKey(property.key) ? (
                <Link
                  to={scheduleHref(spaceId, typeKey)}
                  aria-label={`Edit schedule for ${property.name}`}
                  title={`Edit ${property.name}`}
                  className={`${ICON_BUTTON} [grid-area:more]`}
                >
                  <Pencil aria-hidden size={14} />
                </Link>
              ) : (
                <button
                  type="button"
                  aria-label={`Edit ${property.name} property`}
                  title={`Edit ${property.name}`}
                  className={`${ICON_BUTTON} [grid-area:more]`}
                  onClick={() => setEditingKey(property.key)}
                >
                  <Pencil aria-hidden size={14} />
                </button>
              )}
              <span className="[grid-area:hide]">
                <SmallButton
                  label={`Show ${property.name}`}
                  disabled={disabled}
                  onClick={() => show(property.key)}
                >
                  <Plus aria-hidden size={15} />
                </SmallButton>
              </span>
            </li>
          ))}
        </ul>
      )}
      </div>

      {coarse && view.kind === "table" ? (
        <p className="mt-3 text-data text-faint">Column widths are set on a wide screen.</p>
      ) : null}

      {promoteProperty ? (
        <PromoteColumnDialog
          spaceId={spaceId}
          typeKey={typeKey}
          property={promoteProperty}
          onClose={() => setPromoteKey(null)}
        />
      ) : null}

      {editingProperty ? (
        <PropertyEditorSheet
          spaceId={spaceId}
          property={editingProperty}
          canEdit={canEdit}
          onClose={() => setEditingKey(null)}
        />
      ) : null}
    </section>
  );
}

/**
 * The row's overflow menu: edit the property, and — only for a format that can
 * become a relation — turn the column into one. Whether a promotable property
 * is owned by this type alone is the plan's answer, shown in the wizard before
 * anything is written.
 */
function RowActions({
  spaceId,
  typeKey,
  property,
  disabled,
  onEdit,
  onPromote,
}: {
  spaceId: string;
  typeKey: string;
  property: ShownColumn;
  disabled: boolean;
  onEdit: () => void;
  onPromote: () => void;
}) {
  const handedness = useThumbHandedness();
  const promotable = promotionBlocker(property, 1) === null;
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`More actions for ${property.name}`}
        title={`More actions for ${property.name}`}
        disabled={disabled}
        className={ICON_BUTTON}
      >
        <MoreHorizontal aria-hidden size={15} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          sideOffset={4}
          align={handedness === "left" ? "start" : "end"}
          className="z-50"
        >
          <Menu.Popup className="glass-strong min-w-[15rem] rounded-card p-1.5 text-[13px] text-ink outline-none">
            {isScheduleKey(property.key) ? (
              <Menu.Item
                className={ROW_MENU_ITEM}
                render={<Link to={scheduleHref(spaceId, typeKey)} />}
              >
                <Pencil aria-hidden size={14} className="text-faint" />
                Edit schedule
              </Menu.Item>
            ) : (
              <Menu.Item className={ROW_MENU_ITEM} onClick={onEdit}>
                <Pencil aria-hidden size={14} className="text-faint" />
                Edit property
              </Menu.Item>
            )}
            {promotable ? (
              <Menu.Item className={ROW_MENU_ITEM} onClick={onPromote}>
                <Link2 aria-hidden size={14} className="text-faint" />
                Turn into a relation…
              </Menu.Item>
            ) : null}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

