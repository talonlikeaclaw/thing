import { Dialog } from "@base-ui/react/dialog";
import { CornerDownLeft, Search } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { useNavigate } from "react-router";

import {
  useMe,
  useProperties,
  useSavedQueries,
  useSearch,
  useSpace,
  useSpaces,
  useTrash,
  useTypes,
} from "@/api/queries";
import { InlineError } from "@/components/error-state";
import { useThumbHandedness } from "@/components/handedness";
import { ThingIcon } from "@/components/thing-icon";
import { FormatChip } from "@/components/ui/page";
import {
  SheetCloseButton,
  SheetPopup,
  SheetViewport,
} from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import { dayLabel, isDayTitle, longDayLabel } from "@/lib/daily";
import { useDebouncedValue } from "@/lib/debounce";
import { plural, relativeTime, typeLabel } from "@/lib/format";
import { searchProperties } from "@/lib/property-search";
import { readRecent, recentKey, type RecentItem } from "@/lib/recent";
import { formatLabel } from "@/lib/schema";
import { matchRanges, rank } from "@/lib/search";
import { shiftDay, todayIn } from "@/lib/timezone";
import { monthLabel, monthOf } from "@/lib/views";

interface PaletteItem {
  id: string;
  label: string;
  /** A mono annotation under the label; absent when it would only repeat the section. */
  hint?: string;
  /** A second line: a search result's matching sentence. */
  detail?: string;
  /** A record, type or space glyph; actions carry none. */
  icon?: string;
  /** A short annotation beside the label, e.g. a property's format. */
  chip?: string;
  /** A navigation target, or a callback for actions that are not routes. */
  to?: string;
  run?: () => void;
  disabled?: boolean;
}

type SectionId =
  | "day"
  | "actions"
  | "recent"
  | "records"
  | "queries"
  | "types"
  | "properties"
  | "spaces";

interface PaletteSection {
  id: SectionId;
  label: string;
  items: PaletteItem[];
}

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * The search field. The shell owns it so the bottom bar can focus the field
   * from inside the tap that opens the sheet, which is the only moment iOS
   * Safari raises the keyboard.
   */
  inputRef: RefObject<HTMLInputElement | null>;
  /** Where focus goes when the sheet closes; see `sheetReturnFocus`. */
  returnFocusRef: RefObject<HTMLElement | null>;
  /** The space in the path, or `undefined` on the spaces list. */
  spaceId: string | undefined;
  /** Present for an owner or editor in a space; opens the capture sheet. */
  onCapture?: () => void;
}


/**
 * The journal's two doors: a reader who remembers "yesterday" should not have
 * to work out the date. They are omitted until the space answers, because the
 * day is the space's own civil day, not the browser's.
 */
function dayActions(
  spaceId: string,
  timezone: string | undefined,
  dailyType: string | null | undefined,
): PaletteItem[] {
  if (!timezone || !dailyType) {
    return [];
  }
  const today = todayIn(timezone);
  return [
    {
      id: "action:journal-today",
      label: "Today's note",
      hint: dayLabel(today),
      to: `/s/${spaceId}/daily/${today}`,
    },
    {
      id: "action:journal-previous",
      label: "Yesterday's note",
      hint: dayLabel(shiftDay(today, -1)),
      to: `/s/${spaceId}/daily/${shiftDay(today, -1)}`,
    },
    {
      id: "action:journal-next",
      label: "Tomorrow's note",
      hint: dayLabel(shiftDay(today, 1)),
      to: `/s/${spaceId}/daily/${shiftDay(today, 1)}`,
    },
    {
      id: "action:calendar",
      label: "Calendar",
      hint: monthLabel(monthOf(today)),
      to: `/s/${spaceId}/calendar`,
    },
  ];
}

/**
 * The global command sheet: actions, recent records, types and spaces, plus a
 * ranked search over every record's title and body in the current space.
 */
export function CommandPalette({
  open,
  onOpenChange,
  inputRef,
  returnFocusRef,
  spaceId,
  onCapture,
}: CommandPaletteProps) {
  const me = useMe();
  const spaces = useSpaces(open);
  const space = useSpace(spaceId);
  const types = useTypes(spaceId);
  const properties = useProperties(spaceId);
  const savedQueries = useSavedQueries(spaceId);
  const trash = useTrash(spaceId);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<RecentItem[]>([]);

  const trimmed = query.trim();
  const canEdit = space.data ? space.data.role !== "viewer" : false;
  const typeList = types.data ?? [];
  const debounced = useDebouncedValue(trimmed, 150);
  const search = useSearch(spaceId, debounced);
  const records = search.data?.results ?? [];
  const searching = trimmed !== "" && (debounced !== trimmed || search.isFetching);

  useEffect(() => {
    if (!open) {
      return;
    }
    setQuery("");
    setActive(0);
    const userId = me.data?.id;
    if (spaceId && userId) {
      setRecent(readRecent(window.localStorage, recentKey(userId, spaceId)));
    } else {
      setRecent([]);
    }
  }, [open, spaceId, me.data?.id]);

  // A layout effect runs inside the commit that the opening tap triggered, the
  // last moment iOS still counts as the user's gesture. A passive effect runs
  // after paint, too late for the keyboard on a phone.
  useLayoutEffect(() => {
    if (open) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [open]);

  const actions: PaletteItem[] = [];
  if (spaceId) {
    if (onCapture) {
      actions.push({
        id: "action:capture",
        label: "Quick capture",
        hint: "create a record",
        run: onCapture,
      });
    }
    if (canEdit) {
      actions.push(
        {
          id: "action:new-type",
          label: "New type",
          hint: "create a type",
          to: `/s/${spaceId}/schema?new=type`,
        },
        {
          id: "action:new-property",
          label: "New property",
          hint: "create a property",
          to: `/s/${spaceId}/schema?new=property`,
        },
      );
    }
    actions.push(
      {
        id: "action:schedule",
        label: "Open Schedule",
        to: `/s/${spaceId}/agenda`,
      },
      {
        id: "action:queries",
        label: "Open Queries",
        to: `/s/${spaceId}/queries`,
      },
      ...dayActions(spaceId, space.data?.timezone, space.data?.daily_type),
      {
        id: "action:types",
        label: "Types & properties",
        to: `/s/${spaceId}/schema`,
      },
      {
        id: "action:members",
        label: "Members",
        to: `/s/${spaceId}/members`,
      },
      {
        id: "action:trash",
        label: "Trash",
        to: `/s/${spaceId}/trash`,
      },
      {
        id: "action:settings",
        label: "Settings",
        to: `/s/${spaceId}/settings`,
      },
    );
  }
  actions.push({
    id: "action:spaces",
    label: "All spaces",
    hint: "global",
    to: "/",
  });
  if (!spaceId) {
    actions.unshift({
      id: "action:capture",
      label: "Quick capture",
      hint: "Open a space to capture a record",
      disabled: true,
    });
  }

  const trashed = new Set((trash.data ?? []).map((item) => item.id));
  const recentItems: PaletteItem[] = recent
    .filter((item) => !trashed.has(item.id))
    .map((item) => ({
      id: `recent:${item.id}`,
      label: item.title,
      hint: `${typeLabel(typeList, item.type)} · ${relativeTime(item.at)}`,
      ...(item.icon ? { icon: item.icon } : {}),
      to: `/s/${spaceId}/o/${item.id}`,
    }));
  const queryItems: PaletteItem[] = (savedQueries.data ?? []).map((query) => ({
    id: `query:${query.key}`,
    label: query.name,
    hint: `${plural(query.types.length, "type")} · ${plural(
      query.filter.conditions.length,
      "condition",
    )}`,
    to: `/s/${spaceId}/queries/${query.key}`,
  }));
  const typeItems: PaletteItem[] = typeList.map((type) => ({
    id: `type:${type.key}`,
    label: type.name,
    hint: `${type.object_count} ${type.name_plural.toLowerCase()}`,
    ...(type.icon ? { icon: type.icon } : {}),
    to: `/s/${spaceId}/t/${type.key}`,
  }));
  const spaceItems: PaletteItem[] = (spaces.data ?? []).map((entry) => ({
    id: `space:${entry.id}`,
    label: entry.name,
    hint: entry.role,
    ...(entry.icon ? { icon: entry.icon } : {}),
    to: `/s/${entry.id}`,
  }));
  // A property is a navigation result — its editor lives on the schema page.
  // Only a query lists them: an unfiltered palette would print the whole
  // library ahead of the records a person is usually reaching for.
  const propertyItems: PaletteItem[] =
    trimmed === ""
      ? []
      : searchProperties(properties.data ?? [], trimmed)
          .slice(0, 8)
          .map((property) => ({
            id: `property:${property.key}`,
            label: property.name,
            hint: property.key,
            chip: formatLabel(property.format),
            to: `/s/${spaceId}/schema?tab=properties&property=${encodeURIComponent(property.key)}`,
          }));
  const dailyType = space.data?.daily_type;
  const recordItems: PaletteItem[] = records.map((record) => {
    const isDailyNote = Boolean(
      dailyType && record.type === dailyType && isDayTitle(record.title),
    );
    return {
      id: `record:${record.id}`,
      label: record.title,
      hint: `${record.type_name} · ${relativeTime(record.updated_at)}`,
      ...(record.snippet ? { detail: record.snippet } : {}),
      ...(record.icon ? { icon: record.icon } : {}),
      // A daily note is addressed by its day: opening it there keeps the day
      // context (the strip and the day's work) the record page carries anyway.
      to: isDailyNote
        ? `/s/${spaceId}/daily/${record.title}`
        : `/s/${spaceId}/o/${record.id}${
            trimmed === "" ? "" : `?q=${encodeURIComponent(trimmed)}`
          }`,
    };
  });

  const sections: PaletteSection[] = [];
  const dayItem: PaletteItem | null =
    spaceId && isDayTitle(trimmed)
      ? {
          id: "action:day",
          label: longDayLabel(trimmed),
          hint: "Day",
          to: `/s/${spaceId}/daily/${trimmed}`,
        }
      : null;
  if (trimmed === "") {
    sections.push({ id: "actions", label: "Actions", items: actions });
    if (recentItems.length > 0) {
      sections.push({ id: "recent", label: "Recent", items: recentItems });
    }
    if (queryItems.length > 0) {
      sections.push({ id: "queries", label: "Queries", items: queryItems });
    }
    if (typeItems.length > 0) {
      sections.push({ id: "types", label: "Types", items: typeItems });
    }
    if (spaceItems.length > 0) {
      sections.push({ id: "spaces", label: "Spaces", items: spaceItems });
    }
  } else {
    const rankedActions = rank(trimmed, actions, (item) => `${item.label} ${item.hint ?? ""}`).slice(
      0,
      5,
    );
    const rankedTypes = rank(trimmed, typeItems, (item) => `${item.label} ${item.hint ?? ""}`).slice(
      0,
      5,
    );
    const rankedSpaces = rank(trimmed, spaceItems, (item) => item.label).slice(0, 5);
    const rankedQueries = rank(trimmed, queryItems, (item) => item.label).slice(0, 5);
    if (dayItem) {
      sections.push({ id: "day", label: "Day", items: [dayItem] });
    }
    if (rankedActions.length > 0) {
      sections.push({ id: "actions", label: "Actions", items: rankedActions });
    }
    if (recordItems.length > 0) {
      sections.push({ id: "records", label: "Records", items: recordItems });
    }
    if (rankedQueries.length > 0) {
      sections.push({ id: "queries", label: "Queries", items: rankedQueries });
    }
    if (rankedTypes.length > 0) {
      sections.push({ id: "types", label: "Types", items: rankedTypes });
    }
    if (propertyItems.length > 0) {
      sections.push({ id: "properties", label: "Properties", items: propertyItems });
    }
    if (rankedSpaces.length > 0) {
      sections.push({ id: "spaces", label: "Spaces", items: rankedSpaces });
    }
  }

  const flat = sections.flatMap((section) => section.items);
  const activeIndex = flat.length === 0 ? 0 : Math.min(active, flat.length - 1);
  const activeItem = flat[activeIndex];

  useEffect(() => {
    if (!open) {
      return;
    }
    document
      .getElementById(`palette-option-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex, flat.length]);

  function select(item: PaletteItem) {
    if (item.disabled) {
      return;
    }
    onOpenChange(false);
    item.run?.();
    if (item.to) {
      navigate(item.to);
    }
  }

  function onInputKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flat.length > 0) {
        setActive((activeIndex + 1) % flat.length);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flat.length > 0) {
        setActive((activeIndex - 1 + flat.length) % flat.length);
      }
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(Math.max(flat.length - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (activeItem) {
        select(activeItem);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      onOpenChange(false);
    }
  }

  const handedness = useThumbHandedness();
  const close = <SheetCloseButton label="Close search" />;

  let offset = 0;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {/* Kept mounted so the field exists before the tap that opens the sheet
          (iOS refuses focus on a field mounted by the same tap) and sits
          off-canvas, not `display: none`, while closed. */}
      <Dialog.Portal keepMounted>
        <Dialog.Backdrop className="fixed inset-0 z-40 scrim" />
        <SheetViewport>
          <SheetPopup
            className="sm:w-[36rem]"
            inert={!open}
            initialFocus={() => inputRef.current ?? true}
            finalFocus={() => returnFocusRef.current ?? false}
          >
            <Dialog.Title className="sr-only">Search and commands</Dialog.Title>
            <Dialog.Description className="sr-only">
              Search every record's title and text, plus types, properties, spaces and
              actions.
            </Dialog.Description>

            <div className="px-[var(--space-3)] pt-[var(--space-3)]">
            <div className="flex items-center gap-3 rounded-[16px] bg-raised p-2">
              {handedness === "left" ? close : null}
              <Search aria-hidden size={16} className="shrink-0 text-faint" />
              <input
                ref={inputRef}
                role="combobox"
                aria-expanded
                aria-haspopup="listbox"
                aria-controls="command-palette-list"
                aria-autocomplete="list"
                aria-activedescendant={
                  activeItem ? `palette-option-${activeIndex}` : undefined
                }
                aria-label="Search and commands"
                placeholder="Search titles, text, types, properties and actions."
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={onInputKeyDown}
                className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint pointer-coarse:text-base"
              />
              <kbd className="hidden shrink-0 rounded-full border border-line px-2 py-0.5 font-mono text-[length:var(--text-label)] text-faint sm:block">
                Esc
              </kbd>
              {handedness === "right" ? close : null}
            </div>
            </div>

            <div
              id="command-palette-list"
              role="listbox"
              aria-label="Results"
              aria-busy={searching || undefined}
              className="mx-[var(--space-3)] my-2 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-[22px] bg-inset p-2"
            >
              {search.isError ? (
                <div className="px-3 py-2">
                  <InlineError error={search.error} onRetry={() => void search.refetch()} />
                </div>
              ) : null}
              {flat.length === 0 ? (
                <p className="px-3 py-6 text-[13px] text-muted">
                  {search.isError
                    ? "Search is unavailable right now."
                    : searching
                      ? "Searching this space…"
                      : trimmed === ""
                        ? "No matches. Try a type, a record title, or an action."
                        : `No results match “${trimmed}”.`}
                </p>
              ) : (
                // The entrance explains the sheet opening, not each keystroke:
                // keying on the query remounted and re-faded the list on every
                // debounce pause, which read as instability while typing.
                <div
                  key={trimmed === "" ? "empty" : "active"}
                  role="presentation"
                  className="palette-results"
                >
                  {sections.map((section) => {
                    const base = offset;
                    offset += section.items.length;
                    return (
                      <div key={section.id} role="group" aria-label={section.label}>
                        <div className="flex items-baseline justify-between px-3 pt-2 pb-1">
                          <p aria-hidden className="label">
                            {section.label}
                          </p>
                          <span
                            aria-hidden
                            className="font-mono text-[length:var(--text-label)] tnum text-faint"
                          >
                            {section.items.length}
                          </span>
                        </div>
                        {section.items.map((item, index) => {
                          const flatIndex = base + index;
                          const selected = flatIndex === activeIndex;
                          return (
                            <div
                              key={item.id}
                              id={`palette-option-${flatIndex}`}
                              role="option"
                              aria-selected={selected}
                              aria-disabled={item.disabled || undefined}
                              className={cn(
                                "flex items-start gap-3 rounded-[14px] px-3 py-2 transition-colors pointer-coarse:min-h-11",
                                item.disabled
                                  ? "cursor-default text-faint"
                                  : "cursor-pointer",
                                !item.disabled &&
                                  (selected
                                    ? "bg-accent-wash text-accent-on-wash"
                                    : "text-ink hover:bg-raised/50"),
                              )}
                              onMouseEnter={() => setActive(flatIndex)}
                              onClick={() => select(item)}
                            >
                              <span className="mt-0 flex h-6 w-4 shrink-0 items-center justify-center">
                                {item.icon ? (
                                  <ThingIcon icon={item.icon} size="sm" />
                                ) : (
                                  <CornerDownLeft aria-hidden size={14} className="text-faint" />
                                )}
                              </span>
                              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                <span className="flex min-w-0 items-baseline gap-2">
                                  <span className="min-w-0 truncate text-[length:var(--text-body)]">
                                    <Highlighted text={item.label} query={trimmed} />
                                  </span>
                                  {item.chip ? (
                                    <FormatChip className="shrink-0">{item.chip}</FormatChip>
                                  ) : null}
                                </span>
                                {item.detail ? (
                                  <span
                                    className={cn(
                                      "line-clamp-2 text-data leading-[1.5]",
                                      selected ? "text-accent-on-wash" : "text-muted",
                                    )}
                                  >
                                    <Highlighted text={item.detail} query={trimmed} />
                                  </span>
                                ) : null}
                                {item.hint ? (
                                  <span
                                    className={cn(
                                      "truncate font-mono text-[length:var(--text-label)]",
                                      selected ? "text-accent-on-wash" : "text-faint",
                                    )}
                                  >
                                    {item.hint}
                                  </span>
                                ) : null}
                              </span>
                              {selected && !item.disabled ? (
                                <span
                                  aria-hidden
                                  className="hidden shrink-0 pt-0.5 font-mono text-[length:var(--text-label)] sm:inline"
                                >
                                  ↵
                                </span>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* The footer is the sheet's last row, so the home indicator
                inset belongs here rather than on the popup. */}
            <div className="sheet-footer mx-[var(--space-3)] mb-2 flex items-center justify-between gap-3 rounded-[16px] bg-raised px-3 py-2 text-[length:var(--text-label)] text-faint">
              <span className="hidden font-mono sm:inline pointer-coarse:hidden">↑↓ move · Enter open · Esc close</span>
              <span aria-live="polite" className="font-mono tnum">
                {plural(flat.length, "result")}
              </span>
            </div>
          </SheetPopup>
        </SheetViewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Marks the query's ranges inside a snippet without parsing markdown. */
function Highlighted({ text, query }: { text: string; query: string }) {
  const ranges = matchRanges(text, query);
  if (ranges.length === 0) {
    return text;
  }
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start > cursor) {
      parts.push(text.slice(cursor, start));
    }
    parts.push(
      <mark
        key={`${start}-${end}`}
        className="bg-transparent text-inherit underline decoration-accent decoration-2 underline-offset-2"
      >
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  }
  if (cursor < text.length) {
    parts.push(text.slice(cursor));
  }
  return <>{parts}</>;
}
