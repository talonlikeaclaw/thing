import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";

import { useThumbHandedness } from "@/components/handedness";
import {
  SheetCloseButton,
  SheetHeader,
  SheetPopup,
  SheetTitle,
  SheetViewport,
} from "@/components/ui/sheet";
import { CalendarControls } from "@/components/views/calendar-controls";
import { cn } from "@/lib/cn";
import { formatDay } from "@/lib/display";
import { isCoarsePointer } from "@/lib/media";
import { addMonths, groupByDate, monthGrid, monthLabel, monthOf } from "@/lib/views";

/** The Monday-first weekday row both calendar shapes print. */
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DEFAULT_MAX_CHIPS = 3;
/** Six weeks at 64px: below this the month scrolls instead of shrinking. */
const MIN_FILL_HEIGHT = 6 * 64;
const DAY_PANEL_WIDTH = 272;
const DAY_PANEL_MARGIN = 8;

export interface MonthGridProps<T> {
  month: string;
  today: string;
  items: readonly T[];
  /** The item's `YYYY-MM-DD` day; an empty string leaves it out of the grid. */
  dateOf(item: T): string;
  keyOf(item: T): string;
  /** Where a chip and a day-panel row link to. */
  hrefOf(item: T): string;
  /** The link's `title`, for a chip too narrow to show its text. */
  titleOf?(item: T): string;
  /** The chip's content, not its link. */
  renderChip(item: T): ReactNode;
  /** A whole day-panel row, when the default link + chip is not enough. */
  renderRow?(item: T): ReactNode;
  maxChips?: number;
  /** Shown between the month controls and the grid when there are no items. */
  above?: ReactNode;
  /** Shown after the grid, inside the same block. */
  footer?: ReactNode;
  /**
   * A quiet mark in a cell's header, beside its number — the journal's count
   * of rows due that day. `null` draws nothing.
   */
  dayMarker?(date: string): ReactNode;
  /**
   * Content under the day panel's rows — the journal lists a day's outstanding
   * work and its write action there. `null` leaves the panel footer out.
   */
  dayActions?(date: string): ReactNode;
  /**
   * Where the day panel's own date links. The journal opens that day's page;
   * a type calendar without a day route omits it and the date stays a label.
   */
  dayHref?(date: string): string;
  /** Extra classes on the card, when the caller must change its spacing. */
  className?: string;
  /**
   * Size the week rows to the viewport below the grid, so the whole month is
   * visible without scrolling when the window has room for six 64px rows.
   * The type calendar leaves it off: its cells carry chips and keep their
   * 6.5rem floor.
   */
  fill?: boolean;
  onMonthChange(month: string): void;
}

/**
 * The Monday-first month grid both calendars render: month controls, the
 * weekday row, day cells with a chip cap and `+N more`, and the portalled day
 * panel. It owns geometry, focus and the tap-versus-navigate rule; the caller
 * owns what an item and its actions look like.
 *
 * Handedness never moves anything here: the caller's actions anchor to the
 * thumb edge themselves, and the grid, chips and controls keep reading order.
 */
export function MonthGrid<T>({
  month,
  today,
  items,
  dateOf,
  keyOf,
  hrefOf,
  titleOf,
  renderChip,
  renderRow,
  maxChips = DEFAULT_MAX_CHIPS,
  above,
  footer,
  dayMarker,
  dayActions,
  dayHref,
  className,
  fill = false,
  onMonthChange,
}: MonthGridProps<T>) {
  const handedness = useThumbHandedness();
  const [dayOpen, setDayOpen] = useState<{
    date: string;
    coarse: boolean;
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const dayPanel = useRef<HTMLDivElement | null>(null);
  const dayAnchor = useRef<HTMLElement | null>(null);
  const todayCell = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [calHeight, setCalHeight] = useState<number | null>(null);
  const currentMonth = monthOf(today);

  // The fill month keeps every week in view: the grid takes the height left
  // below its own top edge and its own header, above the phone dock when one is
  // on screen, and its six rows share that height. A narrow phone cannot give
  // six chip-bearing rows 64px each, so below that the grid keeps its floor and
  // the page scrolls; so does a very short window.
  useEffect(() => {
    if (!fill) {
      setCalHeight(null);
      return;
    }
    const grid = gridRef.current;
    if (!grid) {
      return;
    }
    const measure = () => {
      const top = grid.getBoundingClientRect().top + window.scrollY;
      const dock = document.querySelector("[data-phone-bar]");
      const dockRect = dock?.getBoundingClientRect();
      const dockTop =
        dockRect && dockRect.height > 0 ? dockRect.top : window.innerHeight;
      const inset = Math.max(16, window.innerHeight - dockTop + 8);
      const height = window.innerHeight - top - inset;
      setCalHeight(height >= MIN_FILL_HEIGHT ? Math.round(height) : null);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [fill, month]);

  /**
   * `nearest` brings a today that is off screen back into view when the reader
   * asks for it by pressing Today; opening a month never travels on its own,
   * because a page that moves itself loses the reader's place. The bar's height
   * is the cell's `scroll-margin-bottom`.
   */
  function scrollToToday() {
    todayCell.current?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "auto",
    });
  }

  /**
   * The day list is portalled and clamped into the viewport, so it flips on a
   * cell at the right or bottom edge instead of hanging out of the window.
   */
  function openDay(date: string, anchor: HTMLElement) {
    const rect = anchor.getBoundingClientRect();
    const top = Math.max(
      DAY_PANEL_MARGIN,
      Math.min(rect.bottom + 4, window.innerHeight - DAY_PANEL_MARGIN - 96),
    );
    const width = Math.min(DAY_PANEL_WIDTH, window.innerWidth - DAY_PANEL_MARGIN * 2);
    dayAnchor.current = anchor;
    setDayOpen({
      date,
      coarse: isCoarsePointer(),
      top,
      left: Math.min(
        Math.max(DAY_PANEL_MARGIN, rect.left),
        window.innerWidth - width - DAY_PANEL_MARGIN,
      ),
      width,
      maxHeight: window.innerHeight - top - DAY_PANEL_MARGIN,
    });
  }

  useLayoutEffect(() => {
    if (dayOpen?.coarse) {
      // The sheet is a dialog: it traps focus, moves it into the panel and
      // hands it back to the cell when it closes, so this panel stays out of
      // that path.
      return;
    }
    if (dayOpen) {
      // The panel is fixed, but its static position is the end of the body:
      // focusing it without this scrolls the page to the bottom of the
      // document and takes the month's own title out of view.
      dayPanel.current?.focus({ preventScroll: true });
      return;
    }
    dayAnchor.current?.focus({ preventScroll: true });
    dayAnchor.current = null;
  }, [dayOpen]);

  useEffect(() => {
    if (!dayOpen || dayOpen.coarse) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !dayPanel.current?.contains(target)) {
        setDayOpen(null);
      }
    };
    // A fixed panel anchored to a cell would drift, so scrolling the page
    // closes it; the panel's own list must still scroll.
    const onViewportChange = (event: Event) => {
      if (event.target instanceof Node && dayPanel.current?.contains(event.target)) {
        return;
      }
      setDayOpen(null);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", onViewportChange, true);
    window.addEventListener("resize", onViewportChange);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onViewportChange, true);
      window.removeEventListener("resize", onViewportChange);
    };
  }, [dayOpen]);

  const byDate = groupByDate(items, dateOf);
  const weeks = monthGrid(Number(month.slice(0, 4)), Number(month.slice(5, 7)));
  const label = monthLabel(month);
  const dayClose = (
    <button
      type="button"
      aria-label="Close day"
      className="inline-flex h-9 w-9 items-center justify-center text-faint hover:text-ink pointer-coarse:h-11 pointer-coarse:w-11"
      onClick={() => setDayOpen(null)}
    >
      <X aria-hidden size={13} />
    </button>
  );
  const panelActions = dayOpen && dayActions ? dayActions(dayOpen.date) : null;
  const dayLabel = dayOpen ? formatDay(dayOpen.date) : "";
  /**
   * The day's rows and the caller's actions scroll as one: the Journal's panel
   * carries its due rows under the note, and a fixed footer would clip them on
   * a short window. A note is the same chip here as in a week's day column, so
   * the panel is not a second, plainer list.
   */
  const dayPanelBody =
    dayOpen === null ? null : (
      <>
        {(byDate.get(dayOpen.date) ?? []).length === 0 && !panelActions ? (
          <p className="px-1 py-1 text-data text-faint">No records on this day.</p>
        ) : null}
        <div className="mt-1 grid min-h-0 flex-1 gap-1 overflow-y-auto overscroll-contain">
          <ul className="grid gap-0.5">
            {(byDate.get(dayOpen.date) ?? []).map((item) => (
              <li key={keyOf(item)} className="flex min-w-0 items-center gap-1">
                {renderRow ? (
                  renderRow(item)
                ) : (
                  <Link
                    to={hrefOf(item)}
                    title={titleOf?.(item)}
                    className="min-w-0 flex-1 truncate px-1 py-1 hover:bg-raised pointer-coarse:min-h-11"
                    onClick={() => setDayOpen(null)}
                  >
                    {renderChip(item)}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          {panelActions ? <div className="border-t rule pt-1">{panelActions}</div> : null}
        </div>
      </>
    );
  const dayPanelTitle = dayOpen ? (
    dayHref ? (
      <Link
        to={dayHref(dayOpen.date)}
        className="inline-flex items-center transition-colors hover:text-accent"
        onClick={() => setDayOpen(null)}
      >
        {dayLabel}
      </Link>
    ) : (
      dayLabel
    )
  ) : null;

  return (
    /*
     * One card shell for both calendars: the Schedule and the type page render
     * the same matte sheet, month controls and day panel, so the grid is never
     * a bare band on one page and a card on the other. Data stays opaque; only
     * the day panel and the block's own chrome float.
     */
    <div
      className={cn(
        "mt-6 rounded-card-lg border border-line bg-surface p-4 sm:p-5",
        className,
      )}
    >
      {/* The month and its controls are navigation, not thumb actions: the
          label leads, the prev/Today/next pair trails, in both modes. */}
      <CalendarControls
        label={label}
        previousLabel="Previous month"
        nextLabel="Next month"
        onPrevious={() => onMonthChange(addMonths(month, -1))}
        onNext={() => onMonthChange(addMonths(month, 1))}
        onToday={() => {
          if (month === currentMonth) {
            scrollToToday();
            return;
          }
          // The month effect scrolls once the current grid has rendered.
          onMonthChange(currentMonth);
        }}
      />

      {items.length === 0 ? above : null}

      <div
        ref={gridRef}
        className="mt-2 grid grid-cols-7 border-t border-l rule"
        style={
          calHeight === null
            ? undefined
            : {
                height: calHeight,
                gridTemplateRows: `auto repeat(${Math.ceil(weeks.flat().length / 7)}, minmax(0, 1fr))`,
              }
        }
      >
        {WEEKDAYS.map((day) => (
          <div key={day} className="border-r border-b rule px-1.5 py-1">
            <span className="label">{day}</span>
          </div>
        ))}
        {weeks.flat().map((cell) => {
          const bucket = byDate.get(cell.date) ?? [];
          const isToday = cell.date === today;
          return (
            <div
              key={cell.date}
              ref={isToday ? todayCell : undefined}
              className={cn(
                "calendar-day relative scroll-mt-24 border-r border-b rule p-1.5 max-sm:p-1",
                calHeight !== null ? "min-h-0" : "min-h-[6.5rem]",
                cell.inMonth ? "" : "bg-surface/40",
              )}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-1">
                {/*
                  The day number opens the day panel on every pointer, so the
                  calendar's complete and menu actions are reachable without a
                  hover-only affordance inside a chip. A finger gets the same
                  panel by tapping the chip.
                */}
                <button
                  type="button"
                  aria-current={isToday ? "date" : undefined}
                  aria-haspopup="dialog"
                  aria-label={`Records on ${formatDay(cell.date)}`}
                  className={cn(
                    // Seven 44px targets cannot fit a 320px phone (7×44 is
                    // wider than the grid's 254px), so the narrowest phones
                    // keep the number at 36px, exactly the track, so no two day
                    // targets overlap. From 390px the grid has room for the
                    // coarse floor, which is the width most phones report.
                    "tnum -ml-1 inline-flex min-h-6 min-w-6 items-center justify-center rounded-[6px] px-1 font-mono text-[11px] transition-colors hover:bg-raised hover:text-ink pointer-coarse:min-h-11 pointer-coarse:min-w-9 min-[390px]:pointer-coarse:min-w-11",
                    cell.inMonth ? "text-muted" : "text-faint",
                    // `TODAY` is carried from `sm`; below it the ring is the
                    // second, non-colour cue on a cell too narrow for the word.
                    isToday ? "text-accent ring-1 ring-accent/60" : "",
                  )}
                  title={isToday ? "Today" : undefined}
                  onClick={(event) => openDay(cell.date, event.currentTarget)}
                >
                  {Number(cell.date.slice(8, 10))}
                </button>
                <div className="ml-auto flex items-baseline justify-end gap-1 whitespace-nowrap">
                  {isToday ? (
                    <span className="hidden font-mono text-[11px] tracking-[0.08em] text-accent sm:inline">
                      TODAY
                    </span>
                  ) : null}
                  {dayMarker?.(cell.date)}
                </div>
              </div>
              <ul className="mt-1 grid gap-0.5">
                {bucket.slice(0, maxChips).map((item) => (
                  <li key={keyOf(item)} className="min-w-0">
                    <Link
                      to={hrefOf(item)}
                      title={titleOf?.(item)}
                      className="block min-w-0 truncate rounded-[6px] border-l border-line-strong px-1 py-0.5 text-[length:var(--text-small)] text-ink transition-colors hover:bg-raised max-sm:px-0 max-sm:text-[11px] pointer-coarse:flex pointer-coarse:min-h-11 pointer-coarse:items-center pointer-coarse:py-0"
                      onClick={(event) => {
                        // A finger cannot aim at a ~50 px chip, so a tap
                        // opens the day and its full rows.
                        if (!isCoarsePointer()) {
                          return;
                        }
                        event.preventDefault();
                        openDay(cell.date, event.currentTarget);
                      }}
                    >
                      {renderChip(item)}
                    </Link>
                  </li>
                ))}
                {bucket.length > maxChips ? (
                  <li>
                    <button
                      type="button"
                      className="px-1 font-mono text-[11px] text-faint hover:text-ink pointer-coarse:min-h-11"
                      onClick={(event) => openDay(cell.date, event.currentTarget)}
                    >
                      +{bucket.length - maxChips} more
                    </button>
                  </li>
                ) : null}
              </ul>
            </div>
          );
        })}
      </div>

      {dayOpen
        ? createPortal(
            dayOpen.coarse ? (
              /*
               * A finger gets the app's one overlay: a scrim, the sheet
               * geometry and the shared close control, as the filter, the
               * capture sheet and Add property all do. The day's own rows are
               * the same chips and the same work group the week draws.
               */
              <Dialog.Root open onOpenChange={(open) => (open ? undefined : setDayOpen(null))}>
                <Dialog.Portal>
                  <Dialog.Backdrop className="fixed inset-0 z-40 scrim" />
                  <SheetViewport>
                    <SheetPopup className="text-data sm:w-[34rem]">
                      <SheetHeader
                        className={cn(
                          "gap-[var(--space-3)]",
                          handedness === "left" ? "justify-start" : "justify-between",
                        )}
                      >
                        {handedness === "left" ? (
                          <>
                            <SheetCloseButton label="Close day" />
                            <SheetTitle className="tnum min-w-0 flex-1 truncate">
                              {dayPanelTitle}
                            </SheetTitle>
                          </>
                        ) : (
                          <>
                            <SheetTitle className="tnum min-w-0 flex-1 truncate">
                              {dayPanelTitle}
                            </SheetTitle>
                            <SheetCloseButton label="Close day" />
                          </>
                        )}
                      </SheetHeader>
                      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--space-4)] py-[var(--space-3)] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                        {dayPanelBody}
                      </div>
                    </SheetPopup>
                  </SheetViewport>
                </Dialog.Portal>
              </Dialog.Root>
            ) : (
              <div
                ref={dayPanel}
                role="dialog"
                aria-label={`Records on ${dayLabel}`}
                tabIndex={-1}
                className="glass-strong fixed z-50 flex flex-col overflow-hidden rounded-field p-2 text-data focus:outline-none"
                style={{
                  top: dayOpen.top,
                  left: dayOpen.left,
                  width: dayOpen.width,
                  maxHeight: dayOpen.maxHeight,
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setDayOpen(null);
                  }
                }}
              >
                <div className="flex shrink-0 items-baseline justify-between gap-2">
                  {handedness === "left" ? dayClose : null}
                  {dayHref ? (
                    <Link
                      to={dayHref(dayOpen.date)}
                      className="label inline-flex items-center transition-colors hover:text-accent pointer-coarse:min-h-11"
                      onClick={() => setDayOpen(null)}
                    >
                      {dayLabel}
                    </Link>
                  ) : (
                    <span className="label">{dayLabel}</span>
                  )}
                  {handedness === "left" ? null : dayClose}
                </div>
                {dayPanelBody}
              </div>
            ),
            document.body,
          )
        : null}

      {footer}
    </div>
  );
}
