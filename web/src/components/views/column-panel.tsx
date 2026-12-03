import { Menu } from "@base-ui/react/menu";
import {
  Check,
  ChevronDown,
  Link2,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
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
import { PropertyFormatChip } from "@/components/schema/format-chip";
import { PropertyEditorSheet } from "@/components/schema/property-editor";
import { PromoteColumnDialog } from "@/components/schema/promote-column";
import { SmallButton } from "@/components/schema/small-button";
import { Button } from "@/components/ui/controls";
import { PositionMenu } from "@/components/ui/position-menu";
import { SearchRow } from "@/components/ui/search-row";
import { summaryChoices, summaryFixedLabel } from "@/lib/aggregate";
import { searchProperties } from "@/lib/property-search";
import { promotionBlocker } from "@/lib/promotion";
import { isScheduleKey } from "@/lib/schedule";
import { computeKindLabel } from "@/lib/schema";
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

/** A shown column, resolved to the property that names it. */
type ShownColumn = Pick<PropertyDef, "key" | "name" | "format" | "compute">;

/** The row menu's one item shape, so its actions line up at the same height. */
const ROW_MENU_ITEM =
  "flex min-h-9 w-full items-center gap-2 rounded-[10px] px-3 text-left text-ink transition-colors hover:bg-raised pointer-coarse:min-h-11";

/** A column row: one band in the tray, whatever the window is. */
const ROW_CLASS = "rounded-[12px] bg-surface px-3 py-2.5";

/**
 * A row's identity cell: the column's name, which takes the cell's width, and
 * the format chip at its end. The name truncates; the chip keeps its width.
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
    <span className="flex min-w-0 items-center justify-between gap-2 [grid-area:name]">
      <span
        className={`min-w-0 flex-1 truncate text-[14px] leading-snug${accent ? " text-accent" : ""}`}
      >
        {name}
      </span>
      {chip ? <span className="shrink-0">{chip}</span> : null}
    </span>
  );
}

/** The band measures a column offers, its off state, and the default it falls back to. */
function summaryOptions(
  column: Pick<ShownColumn, "key" | "name" | "format">,
  title: boolean,
) {
  const choices = summaryChoices(column.format, title);
  const fallback = {
    value: "" as const,
    label: (title ? "Row count" : summaryFixedLabel(column.format)) ?? "Summary",
  };
  return {
    fallback,
    options: [
      { value: "off" as const, label: "Off" },
      ...(choices.length > 0 ? choices : [fallback]),
    ],
  };
}

interface SummaryControlProps {
  column: Pick<ShownColumn, "key" | "name" | "format">;
  title?: boolean;
  value: string;
  disabled?: boolean;
  onChange: (next: SummaryKind | "" | "off") => void;
  /** The column's format chip: a phone shows it here so the name keeps its row. */
  lead?: ReactNode;
}

/**
 * One column's band control: Off, then the measures the column's format can
 * print, with the format's default first. The row's whole second line opens the
 * menu; a phone also shows the column's format chip beside it.
 */
function SummaryControl({
  column,
  title = false,
  value,
  disabled,
  onChange,
  lead,
}: SummaryControlProps) {
  const handedness = useThumbHandedness();
  const { options, fallback } = summaryOptions(column, title);
  const current = options.find((option) => option.value === value) ?? fallback;

  return (
    <span className="flex min-w-0 flex-col items-stretch gap-1.5 [grid-area:summ] sm:flex-row sm:items-center sm:gap-2">
      {lead ? <span className="shrink-0 self-start sm:hidden">{lead}</span> : null}
      <Menu.Root>
        <Menu.Trigger
          aria-label={`Summary for ${column.name}: ${current.label}`}
          title={`Summary for ${column.name}`}
          disabled={disabled}
          className="flex min-h-9 min-w-0 w-full items-center justify-between gap-2 rounded-[10px] border border-line/70 bg-raised/40 px-3 text-left transition-colors hover:border-line-strong hover:bg-raised/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto sm:flex-1 pointer-coarse:min-h-11"
        >
          <span aria-hidden className="label shrink-0">
            Summary
          </span>
          <span className="flex min-w-0 items-center gap-1">
            <span className="truncate text-[13px] text-ink">{current.label}</span>
            <ChevronDown aria-hidden size={12} className="shrink-0 text-faint" />
          </span>
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner
            sideOffset={4}
            align={handedness === "left" ? "start" : "end"}
            className="z-50"
          >
            <Menu.Popup
              aria-label={`Summary for ${column.name}`}
              className="glass-strong min-w-[13rem] rounded-card p-1.5 text-[13px] text-ink outline-none"
            >
              {options.map((option) => (
                <Menu.Item
                  key={option.value}
                  className={ROW_MENU_ITEM}
                  onClick={() => onChange(option.value)}
                >
                  <span aria-hidden className="w-3.5 shrink-0">
                    {option.value === value ? (
                      <Check aria-hidden size={13} className="text-accent" />
                    ) : null}
                  </span>
                  {option.label}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </span>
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

  const titleChip = <PropertyFormatChip format="text" />;

  return (
    <section
      aria-label="Columns"
      className="columns-table rounded-[16px] bg-inset p-2"
      data-summary={summarising ? "on" : "off"}
    >
      <SearchRow
        value={query}
        onChange={setQuery}
        label="Search properties"
        placeholder="Search properties."
        count={total > 0 ? `${matched} of ${total}` : undefined}
      />

      <Button
        type="button"
        variant="glass"
        className="mt-2 mb-2 min-h-9 w-full justify-start px-2 text-data pointer-coarse:min-h-11"
        disabled={disabled}
        onClick={onAddProperty}
      >
        <Plus aria-hidden size={14} />
        New property
      </Button>

      <div className="columns-body">
      <ul className="mt-1">
        <li className={ROW_CLASS}>
          <ColumnName
            name="Title"
            chip={
              summarising ? (
                <span className="max-sm:hidden">{titleChip}</span>
              ) : (
                titleChip
              )
            }
          />
          {summarising ? (
            <SummaryControl
              column={{ key: "title", name: "Title", format: "text" }}
              title
              value={summaryValue("title")}
              disabled={disabled}
              onChange={(next) => setSummary("title", next)}
              lead={titleChip}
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
          const chip = (
            <PropertyFormatChip
              format={column.format}
              computed={computeKindLabel(column)}
            />
          );
          return (
            <li key={column.key} className={ROW_CLASS}>
              <ColumnName
                name={column.name}
                accent
                chip={
                  summarising ? (
                    <span className="max-sm:hidden">{chip}</span>
                  ) : (
                    chip
                  )
                }
              />
              {summarising ? (
                <SummaryControl
                  column={column}
                  value={summaryValue(column.key)}
                  disabled={disabled}
                  onChange={(next) => setSummary(column.key, next)}
                  lead={chip}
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
            <li key={property.key} className={ROW_CLASS}>
              <ColumnName
                name={property.name}
                chip={
                  <PropertyFormatChip
                    format={property.format}
                    computed={computeKindLabel(property)}
                  />
                }
              />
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

