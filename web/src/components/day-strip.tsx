import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link, useNavigate } from "react-router";

import { usePageShortcuts } from "@/components/page-shortcuts";
import { cn } from "@/lib/cn";
import { dayLabel, dayNumberLabel, longDayLabel } from "@/lib/daily";
import { useGlobalHotkeys, type ShortcutDescriptor } from "@/lib/hotkeys";
import { shiftDay } from "@/lib/timezone";

const step =
  "glass inline-flex min-h-9 max-w-full min-w-0 items-center gap-1 rounded-full px-2 text-[13px] whitespace-nowrap text-ink transition-colors hover:bg-raised/70 active:bg-raised/60 pointer-coarse:min-h-11 sm:px-3";
/** The middle slot when the day is today: the chip's own pressed state. */
const todayChip = "border-accent/40 bg-accent-wash text-accent-on-wash";

/** The three keys a journal answers; the `?` sheet reads this list. */
export const JOURNAL_SHORTCUTS: ShortcutDescriptor[] = [
  { id: "journal-previous", key: "[", keys: "[", label: "Previous day", scope: "Journal" },
  { id: "journal-next", key: "]", keys: "]", label: "Next day", scope: "Journal" },
  { id: "journal-today", key: "t", keys: "T", label: "Today's note", scope: "Journal" },
];

const NO_SHORTCUTS: ShortcutDescriptor[] = [];

interface DayRailProps {
  spaceId: string;
  /** The day on screen, as the journal titles it: `YYYY-MM-DD`. */
  day: string;
  /** The space's civil today, so the middle slot knows when it is one. */
  today: string;
}

/**
 * `‹ Sun 22 Nov · Today · Mon 24 Nov ›` — the day rail a journal day and a
 * journal record share. It is the controls row of the day page's header and
 * the whole content of the record page's glass strip.
 *
 * Stepping is calendar-adjacent, not "next written": the chevrons are always
 * the previous and the next day, because that is what a reader predicts. The
 * middle slot names Today and is a link everywhere except on Today itself,
 * where it is the state it names.
 */
export function DayRail({ spaceId, day, today }: DayRailProps) {
  const previous = shiftDay(day, -1);
  const next = shiftDay(day, 1);
  return (
    <nav aria-label="Day" className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-1">
      <Link
        to={`/s/${spaceId}/daily/${previous}`}
        aria-label={`Previous day, ${dayLabel(previous)}`}
        className={cn(step, "justify-self-start")}
      >
        <ChevronLeft aria-hidden size={15} className="shrink-0" />
        <time className="truncate tnum" dateTime={previous}>
          <span className="sm:hidden">{dayNumberLabel(previous)}</span>
          <span className="max-sm:hidden">{dayLabel(previous)}</span>
        </time>
      </Link>
      {day === today ? (
        <span aria-current="date" className={cn(step, todayChip, "justify-self-center")}>
          Today
        </span>
      ) : (
        <Link to={`/s/${spaceId}/daily/${today}`} className={cn(step, "justify-self-center")}>
          Today
        </Link>
      )}
      <Link
        to={`/s/${spaceId}/daily/${next}`}
        aria-label={`Next day, ${dayLabel(next)}`}
        className={cn(step, "justify-self-end")}
      >
        <time className="truncate tnum" dateTime={next}>
          <span className="sm:hidden">{dayNumberLabel(next)}</span>
          <span className="max-sm:hidden">{dayLabel(next)}</span>
        </time>
        <ChevronRight aria-hidden size={15} className="shrink-0" />
      </Link>
    </nav>
  );
}

/**
 * The rail in its own glass strip. A record page puts it above the record, where
 * a second sticky layer would cover the property column; the day page gives the
 * rail to the shared page header instead.
 */
export function DayStrip({ spaceId, day, today }: DayRailProps) {
  return (
    <header className="glass mb-4 rounded-card-lg px-4 py-3 sm:px-5 sm:py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="display text-title">{longDayLabel(day)}</p>
        <p className="label tnum">{day}</p>
      </div>
      <div className="mt-3 rounded-[26px] pointer-coarse:rounded-[30px] bg-inset p-2">
        <DayRail spaceId={spaceId} day={day} today={today} />
      </div>
    </header>
  );
}

/**
 * The rail's keys, for the surface that is showing a day. `[` and `]` step to
 * the adjacent day and `t` returns to today; all three are reads, so none of
 * them writes a note. They stay out of the way while a field or an overlay has
 * the keyboard, which is why the day page's own notes never eat a typed `t`.
 */
export function useDayHotkeys({
  spaceId,
  day,
  today,
}: {
  spaceId: string;
  /** The day on screen, or `null` when the surface is not a journal day. */
  day: string | null;
  /** The space's civil today; empty until the space has loaded. */
  today: string;
}) {
  const navigate = useNavigate();
  const current = day ?? "";
  const enabled = day !== null && today !== "";

  usePageShortcuts(enabled ? JOURNAL_SHORTCUTS : NO_SHORTCUTS);
  useGlobalHotkeys(
    [
      {
        key: "[",
        run: () => {
          navigate(`/s/${spaceId}/daily/${shiftDay(current, -1)}`);
        },
      },
      {
        key: "]",
        run: () => {
          navigate(`/s/${spaceId}/daily/${shiftDay(current, 1)}`);
        },
      },
      {
        key: "t",
        run: () => {
          navigate(`/s/${spaceId}/daily/${today}`);
        },
      },
    ],
    enabled,
  );
}
