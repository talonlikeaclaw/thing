import {
  ArrowUpDown,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  GalleryVerticalEnd,
  GanttChart,
  Grid3x3,
  Kanban,
  ListTree,
  Plus,
  Rows3,
  Table2,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";

import { useCreateView, useMoveView } from "@/api/queries";
import { ThumbRow, useThumbHandedness } from "@/components/handedness";
import type {
  CreateView,
  Metric,
  PropertyDef,
  TypeDef,
  ViewDef,
  ViewKind,
} from "@/api/types";
import {
  Button,
  FormError,
  SelectField,
  TextField,
} from "@/components/ui/controls";
import { ViewPanel } from "@/components/ui/view-panel";
import { MeasureEditor } from "@/components/views/measure-editor";
import { readError } from "@/lib/display";
import { cn } from "@/lib/cn";
import { useCompactWidth } from "@/lib/media";
import { isCoverFormat, movedViewSlot } from "@/lib/views";

/** One edge action of the view strip: a circle, 44 px on a coarse pointer. */
const EDGE_BUTTON =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-wash text-accent-on-wash transition-colors hover:bg-[color-mix(in_srgb,var(--color-accent)_20%,transparent)] pointer-coarse:size-11";

/** One step of the reorder arrows; sized like the rail's, 44 px on coarse. */
const MOVE_BUTTON =
  "inline-flex h-8 w-8 items-center justify-center rounded-full text-faint transition-colors hover:bg-raised hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-faint pointer-coarse:h-11 pointer-coarse:w-11";

const KINDS: { value: ViewKind; label: string; icon: typeof Table2 }[] = [
  { value: "table", label: "Table", icon: Table2 },
  { value: "board", label: "Board", icon: Kanban },
  { value: "gallery", label: "Gallery", icon: GalleryVerticalEnd },
  { value: "calendar", label: "Calendar", icon: CalendarDays },
  { value: "list", label: "List", icon: Rows3 },
  { value: "pivot", label: "Pivot", icon: Grid3x3 },
  { value: "tree", label: "Tree", icon: ListTree },
  { value: "timeline", label: "Timeline", icon: GanttChart },
];

const KIND_LABELS: Record<ViewKind, string> = {
  table: "table",
  board: "board",
  gallery: "gallery",
  calendar: "calendar",
  list: "list",
  pivot: "pivot",
  tree: "tree",
  timeline: "timeline",
};

/** What one kind shows, and the question it is chosen to answer. */
const KIND_HELP: Record<ViewKind, { shows: string; use: string }> = {
  table: {
    shows: "A grid of records, one property per column.",
    use: "Compare values, edit cells in place and total a column.",
  },
  board: {
    shows: "Cards in one column per option of a select property.",
    use: "Move work through stages such as Todo, Doing and Done.",
  },
  gallery: {
    shows: "Large cards led by a picture or an option's tint.",
    use: "Browse images, collections and visual material.",
  },
  calendar: {
    shows: "Records placed on the day a date property names.",
    use: "See what is due or planned on each day of a month.",
  },
  list: {
    shows: "Title-led lines with each record's first saved properties.",
    use: "Scan a queue and complete or open a record without leaving it.",
  },
  pivot: {
    shows: "Records counted or measured where two select properties cross.",
    use: "Compare groups, with totals down the side and across the foot.",
  },
  tree: {
    shows: "Records nested under the parent their self-relation names.",
    use: "Read a hierarchy and collapse the branches you do not need.",
  },
  timeline: {
    shows: "Bars from one date property to another on a day ruler.",
    use: "See when work overlaps and how long each span runs.",
  },
};

export function viewKindIcon(kind: ViewKind) {
  return KINDS.find((entry) => entry.value === kind)?.icon ?? Table2;
}

export function viewKindLabel(kind: ViewKind): string {
  return KIND_LABELS[kind];
}

interface ViewTabsProps {
  spaceId: string;
  type: TypeDef;
  properties: PropertyDef[];
  selectedKey: string;
  canEdit: boolean;
  onSelect: (key: string) => void;
  onCreated: (key: string) => void;
}

/** The saved-view tabs and the inline form that mints a new one. */
export function ViewTabs({
  spaceId,
  type,
  properties,
  selectedKey,
  canEdit,
  onSelect,
  onCreated,
}: ViewTabsProps) {
  const handedness = useThumbHandedness();
  const create = useCreateView(spaceId, type.key);
  const move = useMoveView(spaceId, type.key);
  const compact = useCompactWidth();
  const [open, setOpen] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<ViewKind>("table");
  const selectProperties = properties.filter((property) => property.format === "select");
  const dateProperties = properties.filter((property) => property.format === "date");
  const coverProperties = properties.filter((property) => isCoverFormat(property.format));
  // A tree needs a single relation whose target is this same type; a relation
  // open to any type cannot promise that every value is a row here.
  const parentProperties = properties.filter(
    (property) =>
      property.format === "relation" &&
      !property.multi &&
      property.target_type === type.key,
  );
  const [groupBy, setGroupBy] = useState("");
  const [cover, setCover] = useState("");
  const [dateProperty, setDateProperty] = useState("");
  const [rowProperty, setRowProperty] = useState("");
  const [parentProperty, setParentProperty] = useState("");
  const [endDateProperty, setEndDateProperty] = useState("");
  const [laneBy, setLaneBy] = useState("");
  const [columnProperty, setColumnProperty] = useState("");
  const [metric, setMetric] = useState<Metric | null>(null);

  const keyboardNav = useRef(false);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const newViewRef = useRef<HTMLButtonElement | null>(null);
  const createFormId = `new-${type.key}-view-form`;
  const [stripOverflow, setStripOverflow] = useState(false);

  // A selected tab that is scrolled out of the strip must become visible at
  // every width, and an arrow-key selection moves focus with it.
  useEffect(() => {
    const tab = document.getElementById(`view-tab-${selectedKey}`);
    tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (keyboardNav.current) {
      keyboardNav.current = false;
      tab?.focus();
    }
  }, [selectedKey]);

  // The phone strip feathers its ends only while it actually scrolls; a strip
  // that fits keeps crisp edges.
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) {
      return;
    }
    const measure = () => setStripOverflow(strip.scrollWidth > strip.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(strip);
    strip.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      strip.removeEventListener("scroll", measure);
    };
  }, [type.views.length]);

  function start() {
    setOpen(true);
    setName("");
    setKind("table");
    setGroupBy(selectProperties[0]?.key ?? "");
    setCover("");
    setDateProperty(
      dateProperties.some((property) => property.key === "due_date")
        ? "due_date"
        : (dateProperties[0]?.key ?? ""),
    );
    setRowProperty(selectProperties[0]?.key ?? "");
    setColumnProperty("");
    setMetric(null);
    setParentProperty(parentProperties[0]?.key ?? "");
    setEndDateProperty("");
    setLaneBy("");
    create.reset();
  }

  /** Sends one view to its neighbouring slot; the ends do nothing. */
  function shift(view: ViewDef, delta: number) {
    const floor = view.key === type.default_view ? 0 : 1;
    const position = movedViewSlot(type.views, view.key, delta, floor);
    if (position !== null) {
      move.mutate({ key: view.key, position });
    }
  }

  function changeKind(next: ViewKind) {
    setKind(next);
    if (next === "board" && !groupBy) {
      setGroupBy(selectProperties[0]?.key ?? "");
    }
    if (next === "calendar" && !dateProperty) {
      setDateProperty(
        dateProperties.some((property) => property.key === "due_date")
          ? "due_date"
          : (dateProperties[0]?.key ?? ""),
      );
    }
    if (next === "pivot" && !rowProperty) {
      setRowProperty(selectProperties[0]?.key ?? "");
    }
    if (next === "tree" && !parentProperty) {
      setParentProperty(parentProperties[0]?.key ?? "");
    }
    if (next === "timeline" && !dateProperty) {
      setDateProperty(
        dateProperties.some((property) => property.key === "due_date")
          ? "due_date"
          : (dateProperties[0]?.key ?? ""),
      );
    }
  }

  const missingSelect = kind === "board" && selectProperties.length === 0;
  const missingDate = kind === "calendar" && dateProperties.length === 0;
  const missingGroup = kind === "board" && !groupBy;
  const missingDateProperty = kind === "calendar" && !dateProperty;
  const missingPivot = kind === "pivot" && selectProperties.length === 0;
  const missingPivotRow = kind === "pivot" && !rowProperty;
  const missingParent = kind === "tree" && parentProperties.length === 0;
  const missingParentProperty = kind === "tree" && !parentProperty;
  const missingTimeline = kind === "timeline" && dateProperties.length === 0;
  const missingTimelineDate = kind === "timeline" && !dateProperty;
  const invalid =
    !name.trim() ||
    missingSelect ||
    missingDate ||
    missingGroup ||
    missingDateProperty ||
    missingPivot ||
    missingPivotRow ||
    missingParent ||
    missingParentProperty ||
    missingTimeline ||
    missingTimelineDate;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalid) {
      return;
    }
    const input: CreateView = { name: name.trim(), kind };
    if (kind === "board") {
      input.group_by = groupBy;
    }
    if (kind === "gallery" && cover) {
      input.cover = cover;
    }
    if (kind === "calendar") {
      input.date_property = dateProperty;
    }
    if (kind === "pivot" && rowProperty) {
      input.row_property = rowProperty;
      if (columnProperty) {
        input.column_property = columnProperty;
      }
      if (metric) {
        input.metric = metric;
      }
    }
    if (kind === "tree" && parentProperty) {
      input.parent_property = parentProperty;
    }
    if (kind === "timeline") {
      input.date_property = dateProperty;
      if (endDateProperty) {
        input.end_date_property = endDateProperty;
      }
      if (laneBy) {
        input.group_by = laneBy;
      }
    }
    create.mutate(input, {
      onSuccess: (detail) => {
        const created = detail.views.at(-1);
        if (created) {
          onCreated(created.key);
        }
        setOpen(false);
      },
    });
  }

  // One cluster in the middle of the strip: Reorder, the saved views, then New
  // view. Nothing pins to the outer edges, so the family reads as one control
  // at every width.
  const reorderSlot = canEdit ? (
    type.views.length > 1 ? (
      <button
        type="button"
        aria-pressed={reordering}
        aria-label={reordering ? "Finish reordering views" : "Reorder views"}
        title={reordering ? "Finish reordering views" : "Reorder views"}
        className={cn(EDGE_BUTTON, reordering && "bg-accent/25 ring-1 ring-accent/50")}
        onClick={() => {
          setOpen(false);
          setReordering((current) => !current);
        }}
      >
        {reordering ? (
          <Check aria-hidden size={15} />
        ) : (
          <ArrowUpDown aria-hidden size={15} />
        )}
      </button>
    ) : null
  ) : null;

  const newViewSlot = canEdit ? (
    reordering ? null : (
      <button
        ref={newViewRef}
        type="button"
        aria-label="New view"
        title="New view"
        aria-expanded={open}
        className={cn(EDGE_BUTTON, open && "ring-1 ring-accent/60")}
        onClick={() => (open ? setOpen(false) : start())}
      >
        <Plus aria-hidden size={15} />
      </button>
    )
  ) : null;

  return (
    <div className="mt-4">
      <div className="flex min-w-0 max-w-full items-center justify-center gap-1.5">
        {handedness === "left" ? newViewSlot : reorderSlot}
        <div className="w-fit min-w-0 max-w-full rounded-full border border-line/80 bg-inset/60 p-1">
          <div
            ref={stripRef}
            role="tablist"
            aria-label="Saved views"
            data-overflow={stripOverflow ? "" : undefined}
            className="view-strip flex w-fit min-w-0 max-w-full flex-nowrap items-center gap-1 overflow-x-auto overscroll-x-contain"
            onKeyDown={(event) => {
              const index = type.views.findIndex((view) => view.key === selectedKey);
              if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                event.preventDefault();
                keyboardNav.current = true;
                const delta = event.key === "ArrowRight" ? 1 : -1;
                const next = type.views[(index + delta + type.views.length) % type.views.length];
                if (next) {
                  onSelect(next.key);
                }
              } else if (event.key === "Home" && type.views[0]) {
                event.preventDefault();
                keyboardNav.current = true;
                onSelect(type.views[0].key);
              } else if (event.key === "End") {
                const last = type.views[type.views.length - 1];
                if (last) {
                  event.preventDefault();
                  keyboardNav.current = true;
                  onSelect(last.key);
                }
              }
            }}
          >
            {type.views.map((view, index) => {
              const Icon = viewKindIcon(view.kind);
              const selected = view.key === selectedKey;
              const isDefault = view.key === type.default_view;
              const tab = (
                <button
                  id={`view-tab-${view.key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`view-panel-${type.key}`}
                  tabIndex={selected ? 0 : -1}
                  title={`${viewKindLabel(view.kind)} view`}
                  className={cn(
                    "flex touch-pan-x items-center gap-1.5 rounded-full px-3 py-1.5 text-[length:var(--text-small)] transition-colors pointer-coarse:min-h-11",
                    // One row: the strip scrolls sideways rather than wrapping a
                    // second line under the first.
                    "shrink-0",
                    selected
                      ? "bg-accent-wash text-accent-on-wash"
                      : "text-muted hover:bg-raised/60 hover:text-ink",
                  )}
                  onClick={() => onSelect(view.key)}
                >
                  <Icon aria-hidden size={14} className="shrink-0" />
                  <span className="max-w-[14rem] truncate">{view.name}</span>
                  {isDefault ? (
                    <span className="font-mono text-[11px] tracking-[0.09em] text-muted">
                      DEFAULT
                    </span>
                  ) : null}
                </button>
              );
              if (!reordering) {
                return <Fragment key={view.key}>{tab}</Fragment>;
              }
              // The default opens the type and sits first; only the views after
              // it can move, and 1 is the earliest slot they may take.
              const pinned = isDefault;
              return (
                <div
                  key={view.key}
                  role="none"
                  className={cn("flex items-stretch", compact ? "w-full" : "shrink-0")}
                >
                  {tab}
                  <span className="flex shrink-0 items-center">
                    <button
                      type="button"
                      aria-label={`Move ${view.name} up`}
                      disabled={pinned || index <= 1 || move.isPending}
                      className={MOVE_BUTTON}
                      onClick={() => shift(view, -1)}
                    >
                      <ChevronUp aria-hidden size={13} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${view.name} down`}
                      disabled={pinned || index === type.views.length - 1 || move.isPending}
                      className={MOVE_BUTTON}
                      onClick={() => shift(view, 1)}
                    >
                      <ChevronDown aria-hidden size={13} />
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        {handedness === "left" ? reorderSlot : newViewSlot}
      </div>

      {canEdit ? (
        <ViewPanel
          title="New view"
          open={open}
          onOpenChange={setOpen}
          anchor={newViewRef}
          // The form grows with the selected kind's explanation; cap it so the
          // footer's Create action stays inside a short viewport.
          popoverClassName="w-[30rem] max-h-[min(34rem,calc(100dvh-21rem))]"
          footer={
            <ThumbRow className="w-full items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                className="min-h-9 px-3 text-[13px] pointer-coarse:min-h-11"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <span aria-hidden className="flex-1" />
              <Button
                type="submit"
                form={createFormId}
                className="min-h-9 px-3 text-[13px] pointer-coarse:min-h-11"
                disabled={invalid || create.isPending}
              >
                {create.isPending ? "Creating…" : "Create view"}
              </Button>
            </ThumbRow>
          }
        >
          <form
            id={createFormId}
            className="grid gap-2 rounded-[20px] bg-inset p-2"
            onSubmit={submit}
            aria-label="New view"
          >
            <FormError message={create.error ? readError(create.error) : null} />
            <div className="grid gap-3 rounded-[12px] bg-surface px-3 py-3">
            <TextField
              label="Name"
              name={`new-${type.key}-view-name`}
              required
              autoFocus
              maxLength={80}
              placeholder="By room"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <div className="grid gap-1.5">
              <span className="label" id={`new-${type.key}-view-kind`}>
                Kind
              </span>
              <div
                role="group"
                aria-labelledby={`new-${type.key}-view-kind`}
                className="grid grid-cols-2 gap-1 min-[420px]:grid-cols-4"
              >
                {KINDS.map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={kind === value}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-[10px] border border-line-interactive/70 bg-raised/40 px-2.5 text-[13px] text-muted transition-colors hover:border-line-strong hover:text-ink aria-pressed:border-accent aria-pressed:text-accent pointer-coarse:min-h-11"
                    onClick={() => changeKind(value)}
                  >
                    <Icon aria-hidden size={14} />
                    {label}
                  </button>
                ))}
              </div>
              <div
                aria-live="polite"
                className="rounded-[10px] border border-line bg-raised/30 px-2.5 py-2"
              >
                <p className="text-[13px] text-ink">{KIND_HELP[kind].shows}</p>
                <p className="mt-0.5 text-data leading-[1.5] text-muted">
                  {KIND_HELP[kind].use}
                </p>
              </div>
            </div>

          {kind === "board" ? (
            missingSelect ? (
              <p className="max-w-[62ch] border-l border-warning pl-3 text-[13px] text-warning">
                A board groups by a select property. Add a select property to this type
                in Types & properties first.
              </p>
            ) : (
              <SelectField
                label="Group by"
                value={groupBy}
                options={selectProperties.map((property) => ({
                  value: property.key,
                  label: property.name,
                }))}
                onValueChange={setGroupBy}
              />
            )
          ) : null}

          {kind === "gallery" ? (
            <SelectField
              label="Cover property"
              value={cover}
              options={[
                { value: "", label: "No cover (type icon)" },
                ...coverProperties.map((property) => ({
                  value: property.key,
                  label: property.name,
                })),
              ]}
              onValueChange={setCover}
              hint={
                coverProperties.length === 0
                  ? "Add an image, attachment or select property in Types & properties first."
                  : undefined
              }
            />
          ) : null}

          {kind === "calendar" ? (
            missingDate ? (
              <p className="max-w-[62ch] border-l border-warning pl-3 text-[13px] text-warning">
                A calendar places records on a date property. Add a date property to this
                type in Types & properties first.
              </p>
            ) : (
              <SelectField
                label="Date property"
                value={dateProperty}
                options={dateProperties.map((property) => ({
                  value: property.key,
                  label: property.name,
                }))}
                onValueChange={setDateProperty}
              />
            )
          ) : null}

          {kind === "pivot" ? (
            missingPivot ? (
              <p className="max-w-[62ch] border-l border-warning pl-3 text-[13px] text-warning">
                A pivot needs a select property to row the grid by. Add one to this type
                in Types &amp; properties first.
              </p>
            ) : (
              <div className="grid gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <SelectField
                    label="Pivot rows by"
                    value={rowProperty}
                    options={selectProperties.map((property) => ({
                      value: property.key,
                      label: property.name,
                    }))}
                    onValueChange={setRowProperty}
                  />
                  <SelectField
                    label="Columns"
                    value={columnProperty}
                    options={[
                      { value: "", label: "No columns (one column)" },
                      ...selectProperties.map((property) => ({
                        value: property.key,
                        label: property.name,
                      })),
                    ]}
                    onValueChange={setColumnProperty}
                  />
                </div>
                <MeasureEditor
                  properties={properties}
                  value={metric}
                  onChange={setMetric}
                />
              </div>
            )
          ) : null}

          {kind === "tree" ? (
            missingParent ? (
              <p className="max-w-[62ch] border-l border-warning pl-3 text-[13px] text-warning">
                A tree needs a single relation to this same type. Add one to this type in
                Types & properties first.
              </p>
            ) : (
              <SelectField
                label="Parent relation"
                value={parentProperty}
                options={parentProperties.map((property) => ({
                  value: property.key,
                  label: property.name,
                }))}
                onValueChange={setParentProperty}
              />
            )
          ) : null}

          {kind === "timeline" ? (
            missingTimeline ? (
              <p className="max-w-[62ch] border-l border-warning pl-3 text-[13px] text-warning">
                A timeline places records on a date property. Add a date property to this
                type in Types & properties first.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                <SelectField
                  label="Date property"
                  value={dateProperty}
                  options={dateProperties.map((property) => ({
                    value: property.key,
                    label: property.name,
                  }))}
                  onValueChange={setDateProperty}
                />
                <SelectField
                  label="End date property"
                  value={endDateProperty}
                  options={[
                    { value: "", label: "No end date" },
                    ...dateProperties.map((property) => ({
                      value: property.key,
                      label: property.name,
                    })),
                  ]}
                  onValueChange={setEndDateProperty}
                />
                <SelectField
                  label="Lanes"
                  value={laneBy}
                  options={[
                    { value: "", label: "No lanes" },
                    ...selectProperties.map((property) => ({
                      value: property.key,
                      label: property.name,
                    })),
                  ]}
                  onValueChange={setLaneBy}
                />
              </div>
            )
          ) : null}

          <p className="max-w-[62ch] text-data text-muted">
            The new view starts with the default view's filter and sort; column-based
            kinds also copy its columns. The kind is fixed after creation.
          </p>

            </div>
          </form>
        </ViewPanel>
      ) : null}
    </div>
  );
}
