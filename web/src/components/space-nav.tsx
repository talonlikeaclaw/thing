import { Dialog } from "@base-ui/react/dialog";
import {
  ArrowUpDown,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronUp,
  House,
  Images,
  Keyboard,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  Settings,
  Shapes,
  Sun,
  Table2,
  TextSearch,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useMatch, useNavigate } from "react-router";

import { useAgenda, useMe, useObject, useSpace, useSpaces } from "@/api/queries";
import type { Role, SpaceSummary, TypeSummary } from "@/api/types";
import { useThumbHandedness } from "@/components/handedness";
import { usePalette } from "@/components/palette-context";
import { useQuickCapture } from "@/components/quick-capture";
import { useShortcuts } from "@/components/shortcut-context";
import { ThingIcon } from "@/components/thing-icon";
import { SheetPopup, SheetViewport } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import { isDayTitle } from "@/lib/daily";
import {
  DEFAULT_NAV_ORDER,
  moveNavLink,
  navAvailability,
  navLinkActive,
  navOrderKey,
  visibleNavOrder,
  readNavOrder,
  writeNavOrder,
  type NavLink,
} from "@/lib/nav-order";
import { PHONE_SPACE_SLOT_ID } from "@/lib/phone";

interface SpaceNavProps {
  spaceId: string;
  types: TypeSummary[];
  role: Role;
  /** The desktop rail's width; the phone sheet never folds. */
  folded?: boolean;
  onToggleFold?: () => void;
  /** Unfold without writing the reader's preference, as Reorder does. */
  onUnfold?: () => void;
}

/**
 * Every rail destination; `path` is empty for the space's own index. `short`
 * is the compact label a phone grid uses when the rail's full name would
 * truncate in a half-width cell.
 */
export const NAV_DESTINATIONS: Record<
  NavLink,
  { label: string; short?: string; path: string; icon: typeof House }
> = {
  overview: { label: "Overview", path: "", icon: House },
  today: { label: "Today", path: "daily", icon: Sun },
  calendar: { label: "Calendar", path: "calendar", icon: CalendarRange },
  schedule: { label: "Schedule", path: "agenda", icon: CalendarDays },
  queries: { label: "Queries", path: "queries", icon: TextSearch },
  schema: { label: "Types & properties", short: "Types", path: "schema", icon: Shapes },
  library: { label: "Library", path: "library", icon: Images },
  members: { label: "Members", path: "members", icon: Users },
  settings: { label: "Settings", path: "settings", icon: Settings },
  trash: { label: "Trash", path: "trash", icon: Trash2 },
};

/** The in-tab signal that one reader's saved rail order changed. */
const NAV_ORDER_EVENT = "thing:nav-order";

/**
 * One reader's rail order for one space. The Overview's quick-nav reads the
 * same order, so the rail and the cover sheet never disagree about where a
 * destination sits — including while the reader reorders the rail in place.
 */
export function useNavOrder(
  userId: string | undefined,
  spaceId: string,
): [NavLink[], (order: NavLink[]) => void] {
  const [order, setOrder] = useState<NavLink[]>(DEFAULT_NAV_ORDER);
  useEffect(() => {
    setOrder(
      userId
        ? readNavOrder(window.localStorage, navOrderKey(userId, spaceId))
        : [...DEFAULT_NAV_ORDER],
    );
  }, [userId, spaceId]);
  useEffect(() => {
    if (!userId) {
      return;
    }
    const key = navOrderKey(userId, spaceId);
    const sync = (event: Event) => {
      if ((event as CustomEvent<{ key?: string }>).detail?.key === key) {
        setOrder(readNavOrder(window.localStorage, key));
      }
    };
    window.addEventListener(NAV_ORDER_EVENT, sync);
    return () => window.removeEventListener(NAV_ORDER_EVENT, sync);
  }, [userId, spaceId]);
  return [order, setOrder];
}

/**
 * One rail row. Quiet at rest; the current page is ink text behind a 2px
 * accent rule, never a filled chip, so the rail stays a list rather than a
 * toolbar.
 */
function railItem(active: boolean, folded = false) {
  return cn(
    "glass flex min-h-9 min-w-0 items-center gap-2 rounded-full py-2 pl-3 pr-3 text-[14px] text-muted transition-colors hover:bg-raised/70 hover:text-ink pointer-coarse:min-h-11",
    active && "bg-accent-wash text-accent-on-wash",
    folded && "size-11 min-h-11 justify-center gap-0 p-0",
  );
}

/**
 * The space switcher and the space's tables, plus the utility links.
 *
 * The current link comes from the pathname, so every surface under a space
 * shares one truthful rail. Below `lg` the rail becomes a bottom bar that
 * opens the same links as a sheet, within reach of a thumb; the table is not
 * pushed below the fold.
 */
export function SpaceNav({
  spaceId,
  types,
  role,
  folded = false,
  onToggleFold,
  onUnfold,
}: SpaceNavProps) {
  const location = useLocation();
  const pathname = location.pathname;
  const spaces = useSpaces();
  const space = useSpace(spaceId);
  const agenda = useAgenda(spaceId, { days: 14 });
  const me = useMe();
  const capture = useQuickCapture();
  const palette = usePalette();
  const shortcuts = useShortcuts();
  const handedness = useThumbHandedness();
  const list: SpaceSummary[] = spaces.data ?? [];
  /*
   * A daily note is the day it records, so Today stays lit once the note
   * exists and the address is the record's page. The query is the one the
   * record page already made, so the rail adds no request.
   */
  const objectMatch = useMatch("/s/:spaceId/o/:objectId");
  const openRecord = useObject(spaceId, objectMatch?.params.objectId);
  const journalOpen = Boolean(
    space.data?.daily_type &&
      openRecord.data?.type === space.data.daily_type &&
      isDayTitle(openRecord.data.title),
  );
  // The rail badge reports the whole space, never a page filter: every overdue
  // row is inside the default window.
  const overdue = agenda.data?.rows.filter((row) => row.status === "overdue").length ?? 0;
  // The month is offered while a day or a scheduled type can appear in it.
  const dated = Boolean(space.data?.daily_type) || types.some((type) => type.schedule);
  // The rail and the Overview's quick-nav read one availability rule, so a
  // hidden link never takes a slot the reader cannot move it from.
  const available = navAvailability({
    dailyType: Boolean(space.data?.daily_type),
    dated,
  });
  const userId = me.data?.id;
  const [order, setOrder] = useNavOrder(userId, spaceId);
  const [reordering, setReordering] = useState(false);
  /*
   * A move reflows the rows, so the arrow the reader just pressed is no longer
   * under the pointer. Holding both arrows for a beat keeps a second click
   * from landing on the neighbour and undoing the move it followed.
   */
  const [reorderHeld, setReorderHeld] = useState(false);
  const holdTimer = useRef<number | undefined>(undefined);
  const [mobileOpen, setMobileOpen] = useState(false);
  // The shell owns the header; the space sheet owns its trigger. The trigger
  // is portalled into the header slot after mount, because the header is not
  // in the DOM yet when this component first renders.
  const [phoneSlot, setPhoneSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setPhoneSlot(document.getElementById(PHONE_SPACE_SLOT_ID));
  }, []);

  useEffect(() => {
    setReordering(false);
  }, [userId, spaceId]);

  // A selection has already gone where it was going; put the sheet away.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  function move(link: NavLink, delta: number) {
    if (reorderHeld) {
      return;
    }
    const next = moveNavLink(order, available, link, delta);
    if (next === order) {
      return;
    }
    setOrder(next);
    if (userId) {
      const key = navOrderKey(userId, spaceId);
      writeNavOrder(window.localStorage, key, next);
      window.dispatchEvent(new CustomEvent(NAV_ORDER_EVENT, { detail: { key } }));
    }
    setReorderHeld(true);
    window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => setReorderHeld(false), 250);
  }

  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  const close = () => setMobileOpen(false);

  // The header names the space and opens the same sheet. The chevron points
  // down because the sheet rises from the bottom of the screen.
  const phoneSpaceTrigger = (
    <Dialog.Trigger
      key="space-header"
      aria-label={`Switch space, currently ${space.data?.name ?? "this space"}`}
      className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-field px-1.5 text-left transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent data-[popup-open]:text-ink"
    >
      <ThingIcon icon={space.data?.icon} name={space.data?.name} size="sm" />
      <span className="min-w-0 flex-1 truncate text-[14px] text-ink">
        {space.data?.name ?? "This space"}
      </span>
      <ChevronDown aria-hidden size={14} className="shrink-0 text-faint" />
    </Dialog.Trigger>
  );

  // The bottom bar keeps the sheet within thumb reach. It is a labelled
  // destination, not a second bare icon, so it reads apart from Capture and
  // Search and shares their active marker.
  // The trigger owns the bar's empty width, not just its icon: a thumb lands
  // on "the left of the bar", so the whole idle area opens the space sheet and
  // its contents sit against their own edge.
  const spaceTrigger = (
    <Dialog.Trigger
      key="space"
      aria-label={`Space menu for ${space.data?.name ?? "this space"}`}
      className={cn(barTab(mobileOpen), "justify-self-stretch")}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-8 place-items-center rounded-full transition-colors",
          mobileOpen && "bg-accent-wash text-accent-on-wash",
        )}
      >
        <ThingIcon icon={space.data?.icon} name={space.data?.name} size="sm" />
      </span>
      <span>Space</span>
    </Dialog.Trigger>
  );

  // The dock is three cells: the space sheet, the one saturated action, and
  // search. Handedness swaps the outer cells; the capture circle stays in the
  // middle so the thumb finds the same raised control from either side.
  const captureAction = (
    <button
      key="capture"
      type="button"
      aria-label="Capture a record (C)"
      aria-haspopup="dialog"
      className="action-circle press-scale mx-auto grid size-14 place-items-center transition-transform"
      onClick={() => capture.open()}
    >
      <Plus aria-hidden size={23} strokeWidth={2.4} />
    </button>
  );

  const searchAction = (
    <BarAction
      key="search"
      label="Search and commands"
      active={palette.isOpen}
      onClick={palette.open}
      icon={<Search aria-hidden size={18} strokeWidth={2} />}
    >
      Search
    </BarAction>
  );

  const captureSlot = capture.available ? (
    captureAction
  ) : (
    <span key="capture-empty" aria-hidden className="size-14" />
  );

  const barActions = (
    <>
      {handedness === "left" ? (
        <>
          {searchAction}
          {captureSlot}
        </>
      ) : (
        <>
          {captureSlot}
          {searchAction}
        </>
      )}
    </>
  );

  const sheetTitle = (
    <Dialog.Title key="title" className="label">
      Space navigation
    </Dialog.Title>
  );

  // Pinned beside the close control: the utilities list is the part most likely
  // to be cut by the sheet's fold, so its toggle must not live there.
  const sheetReorder = (
    <button
      key="reorder"
      type="button"
      aria-pressed={reordering}
      className="label inline-flex min-h-9 items-center gap-1.5 rounded-field px-1.5 text-faint transition-colors hover:text-accent pointer-coarse:min-h-11"
      onClick={() => setReordering((current) => !current)}
    >
      {reordering ? (
        <Check aria-hidden size={13} />
      ) : (
        <ArrowUpDown aria-hidden size={13} />
      )}
      {reordering ? "Done" : "Reorder"}
    </button>
  );

  const sheetClose = (
    <Dialog.Close
      key="close"
      aria-label="Close space navigation"
      className={cn(
        "inline-flex min-h-11 min-w-11 items-center justify-center rounded-field text-faint transition-colors hover:text-ink",
        handedness === "left" ? "-ml-2" : "-mr-2",
      )}
    >
      <X aria-hidden size={17} />
    </Dialog.Close>
  );

  return (
    <>
      <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        {/* The page wrapper animates a transform, which would become the
            containing block of a fixed child; the dock lives on the body. */}
        {createPortal(
          <div
            data-phone-bar
            className="fixed left-[max(0.5rem,env(safe-area-inset-left))] right-[max(0.5rem,env(safe-area-inset-right))] bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 lg:hidden"
          >
            <div className="glass mx-auto grid h-[4.25rem] max-w-md grid-cols-[1fr_auto_1fr] items-center gap-1 rounded-full px-2 shadow-[var(--shadow-dock)]">
              {handedness === "left" ? (
                <>
                  {barActions}
                  {spaceTrigger}
                </>
              ) : (
                <>
                  {spaceTrigger}
                  {barActions}
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
        {phoneSlot ? createPortal(phoneSpaceTrigger, phoneSlot) : null}

        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 scrim lg:hidden" />
          <SheetViewport placement="bottom" className="lg:hidden">
            <SheetPopup>
              <div className="shrink-0 pt-4 pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))]">
                <div
                  className={cn(
                    "flex items-center gap-3",
                    handedness === "left" ? "justify-start" : "justify-between",
                  )}
                >
                  {handedness === "left" ? (
                    <>
                      <span className="flex shrink-0 items-center gap-1">
                        {sheetClose}
                        {sheetReorder}
                      </span>
                      {sheetTitle}
                    </>
                  ) : (
                    <>
                      {sheetTitle}
                      <span className="flex shrink-0 items-center gap-1">
                        {sheetReorder}
                        {sheetClose}
                      </span>
                    </>
                  )}
                </div>
                <Dialog.Description className="sr-only">
                  Switch spaces, open a type, or reach a space page.
                </Dialog.Description>
              </div>
              <div
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-3 pb-3 pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))]"
              >
                <SpaceSwitcher
                  id="space-switcher-mobile"
                  spaceId={spaceId}
                  spaceName={space.data?.name ?? "This space"}
                  list={list}
                  onNavigate={close}
                />
                <div className="mt-4">
                  <NavLinks
                    spaceId={spaceId}
                    pathname={pathname}
                    order={order}
                    available={available}
                    overdue={overdue}
                    reordering={reordering}
                    held={reorderHeld}
                    journalOpen={journalOpen}
                    onMove={move}
                    onToggleReorder={() => setReordering((current) => !current)}
                    onNavigate={close}
                    showReorderControl={false}
                  />
                </div>
                <div className="mt-4 border-t rule pt-3">
                  <TypesList
                    spaceId={spaceId}
                    types={types}
                    pathname={pathname}
                    canEdit={role !== "viewer"}
                    onNavigate={close}
                  />
                </div>
              </div>
              {/* A phone has no `?` key. The sheet's footer is the one place
                  the shortcut list can be reached from the thumb, and it
                  stays put while the list above it scrolls. */}
              <div
                className={cn(
                  "flex shrink-0 items-center border-t rule pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))] pb-2 pt-2",
                  handedness === "left" ? "justify-start" : "justify-end",
                )}
              >
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 rounded-field px-1.5 text-[13px] text-muted transition-colors hover:text-ink"
                  onClick={() => {
                    close();
                    shortcuts.open();
                  }}
                >
                  <Keyboard aria-hidden size={16} />
                  Keyboard shortcuts
                </button>
              </div>
            </SheetPopup>
          </SheetViewport>
        </Dialog.Portal>
      </Dialog.Root>

      <aside
        id="space-rail"
        aria-label="Space navigation"
        className={cn(
          "glass hidden rounded-card-lg duration-[180ms] ease-[cubic-bezier(0.2,0,0,1)] motion-safe:transition-[padding] motion-reduce:transition-none lg:sticky lg:top-[calc(var(--shell-header-h)+0.5rem)] lg:block lg:max-h-[calc(100dvh-var(--shell-header-h)-1.5rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain",
          folded ? "p-2" : "p-4",
        )}
      >
        <SpaceSwitcher
          id="space-switcher"
          spaceId={spaceId}
          spaceName={space.data?.name ?? "This space"}
          spaceIcon={space.data?.icon}
          list={list}
          folded={folded}
          control={
            <button
              type="button"
              aria-expanded={!folded}
              aria-controls="space-rail"
              aria-label={folded ? "Unfold navigation" : "Fold navigation"}
              title={folded ? "Unfold navigation" : "Fold navigation"}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-raised/60 hover:text-ink"
              onClick={() => {
                if (!folded) {
                  setReordering(false);
                }
                onToggleFold?.();
              }}
            >
              {folded ? (
                <PanelLeftOpen aria-hidden size={16} strokeWidth={1.5} />
              ) : (
                <PanelLeftClose aria-hidden size={16} strokeWidth={1.5} />
              )}
            </button>
          }
        />

        <div className={cn("flex flex-col", folded ? "mt-2 gap-1" : "mt-4")}>
          <NavLinks
            spaceId={spaceId}
            pathname={pathname}
            order={order}
            available={available}
            overdue={overdue}
            reordering={reordering}
            held={reorderHeld}
            journalOpen={journalOpen}
            onMove={move}
            onToggleReorder={() => {
              onUnfold?.();
              setReordering((current) => !current);
            }}
            folded={folded}
          />
        </div>

        <div className={cn("border-t rule", folded ? "mt-2 pt-2" : "mt-4 pt-3")}>
          <TypesList
            spaceId={spaceId}
            types={types}
            pathname={pathname}
            folded={folded}
            canEdit={role !== "viewer"}
          />
        </div>
      </aside>
    </>
  );
}

/**
 * One labelled destination in the phone's bottom bar: icon over a readable
 * label, a 44px target, and a 2px accent marker at the top edge while its
 * surface is open. Never a row of identical bare icons.
 */
function barTab(active: boolean) {
  return cn(
    "relative flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-full px-2 text-[11px] leading-none text-muted transition-colors hover:text-ink",
    active && "text-ink",
  );
}

/** A labelled action in the phone's bottom bar. */
function BarAction({
  label,
  active,
  onClick,
  icon,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <button type="button" aria-label={label} className={barTab(active)} onClick={onClick}>
      <span
        aria-hidden
        className={cn(
          "grid size-8 place-items-center rounded-full transition-colors",
          active && "bg-accent-wash text-accent-on-wash",
        )}
      >
        {icon}
      </span>
      <span>{children}</span>
    </button>
  );
}

function SpaceSwitcher({
  id,
  spaceId,
  spaceName,
  spaceIcon,
  list,
  folded = false,
  control,
  onNavigate,
}: {
  id: string;
  spaceId: string;
  spaceName: string;
  spaceIcon?: string | null;
  list: SpaceSummary[];
  folded?: boolean;
  /** The rail's fold toggle, in the same row as the Space label. */
  control?: ReactNode;
  onNavigate?: () => void;
}) {
  const navigate = useNavigate();
  const current = list.find((entry) => entry.id === spaceId);
  return (
    <div className={cn("border-b rule", folded ? "pb-2" : "pb-3")}>
      <div
        className={cn(
          "flex items-center gap-2",
          folded ? "justify-center" : "justify-between",
        )}
      >
        <label className={folded ? "sr-only" : "label text-faint"} htmlFor={id}>
          Space
        </label>
        {control}
      </div>
      {folded ? (
        <div className="relative mx-auto size-11 rounded-field focus-within:ring-2 focus-within:ring-accent">
          <span
            aria-hidden
            className="glass pointer-events-none grid size-11 place-items-center rounded-full text-ink"
          >
            <ThingIcon
              icon={current?.icon ?? spaceIcon}
              name={current?.name ?? spaceName}
              size="md"
            />
          </span>
          <select
            id={id}
            aria-label={`Space: ${current?.name ?? spaceName}`}
            className="absolute inset-0 size-11 cursor-pointer appearance-none rounded-field text-[16px] opacity-0"
            value={spaceId}
            onChange={(event) => {
              if (event.target.value !== spaceId) {
                navigate(`/s/${event.target.value}`);
                onNavigate?.();
              }
            }}
          >
            {list.some((entry) => entry.id === spaceId) ? null : (
              <option value={spaceId}>{spaceName}</option>
            )}
            {list.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.icon ? `${entry.icon} ` : ""}
                {entry.name}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="mt-2 rounded-[26px] pointer-coarse:rounded-[30px] bg-inset p-2">
          <select
            id={id}
            className="glass h-9 w-full rounded-full px-3 text-[14px] text-ink transition-colors hover:bg-raised/70 focus:border-accent pointer-coarse:h-11 pointer-coarse:text-[16px]"
            value={spaceId}
            onChange={(event) => {
              if (event.target.value !== spaceId) {
                navigate(`/s/${event.target.value}`);
                onNavigate?.();
              }
            }}
          >
            {list.some((entry) => entry.id === spaceId) ? null : (
              <option value={spaceId}>{spaceName}</option>
            )}
            {list.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.icon ? `${entry.icon} ` : ""}
                {entry.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

export function TypesList({
  spaceId,
  types,
  pathname,
  folded = false,
  canEdit = false,
  onNavigate,
}: {
  spaceId: string;
  types: TypeSummary[];
  pathname: string;
  folded?: boolean;
  canEdit?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div>
      {folded ? null : (
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5">
            <Table2 aria-hidden size={14} className="shrink-0 text-faint" />
            <span className="label text-faint">Types</span>
            <span className="tnum font-mono text-[11px] leading-none text-faint">
              {types.length}
            </span>
          </span>
          {canEdit ? (
            <Link
              to={`/s/${spaceId}/schema?new=type`}
              onClick={onNavigate}
              className="inline-flex min-h-7 shrink-0 items-center gap-1 rounded-full border border-line/70 bg-raised/35 py-0 pl-1.5 pr-2 text-[11px] font-medium leading-none text-muted transition-[background-color,border-color,color] duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:border-line-interactive hover:bg-raised hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent pointer-coarse:min-h-11"
            >
              <Plus aria-hidden size={12} />
              New type
            </Link>
          ) : null}
        </div>
      )}
      {types.length === 0 ? null : (
        <ul
          className={cn(
            folded
              ? "flex flex-col gap-1"
              : "mt-2 grid grid-cols-[minmax(0,1fr)] gap-1.5 rounded-[26px] pointer-coarse:rounded-[30px] bg-inset p-2",
          )}
        >
          {types.map((type) => {
            const to = `/s/${spaceId}/t/${type.key}`;
            const active = pathname === to;
            return (
              <li
                key={type.key}
                className={cn(
                  "group flex min-w-0 items-center transition-colors",
                  folded
                    ? cn(
                        "rounded-full",
                        active ? "bg-accent-wash" : "hover:bg-raised/60",
                      )
                    : cn(
                        "rounded-full",
                        "glass",
                        active ? "bg-accent-wash" : "hover:bg-raised/70",
                      ),
                )}
              >
                <Link
                  to={to}
                  aria-current={active ? "page" : undefined}
                  title={folded ? type.name_plural : undefined}
                  onClick={onNavigate}
                  className={cn(
                    folded
                      ? cn(railItem(active, true), "mx-auto")
                      : cn(
                          "flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-full py-2 pl-3 pr-3 text-[14px] transition-colors pointer-coarse:min-h-11",
                          active ? "text-accent-on-wash" : "text-muted hover:text-ink",
                        ),
                  )}
                >
                  <span className={cn(folded ? "flex items-center" : "flex min-w-0 items-center gap-1.5")}>
                    <ThingIcon icon={type.icon} name={type.name} size="sm" />
                    <span className={folded ? "sr-only" : "truncate"}>{type.name_plural}</span>
                  </span>
                </Link>
                {canEdit && !folded ? (
                  <Link
                    to={`/s/${spaceId}/schema?type=${type.key}#type-editor`}
                    aria-label={`Edit ${type.name}`}
                    title={`Edit ${type.name}`}
                    onClick={onNavigate}
                    className={cn(
                      "mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-line/70 bg-inset opacity-0 transition-colors hover:border-line-strong hover:text-ink focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent group-hover:opacity-100 pointer-coarse:size-11 pointer-coarse:opacity-100",
                      active ? "text-accent-on-wash" : "text-faint",
                    )}
                  >
                    <Pencil aria-hidden size={13} />
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function NavLinks({
  spaceId,
  pathname,
  order,
  available,
  overdue,
  reordering,
  held,
  journalOpen,
  onMove,
  onToggleReorder,
  onNavigate,
  showReorderControl,
  folded = false,
}: {
  spaceId: string;
  pathname: string;
  order: NavLink[];
  available: ReadonlySet<NavLink>;
  overdue: number;
  reordering: boolean;
  /** A move just reflowed the rows; the arrows wait a beat. */
  held: boolean;
  /** A daily note is open, so Today is the page's own destination. */
  journalOpen: boolean;
  onMove: (link: NavLink, delta: number) => void;
  onToggleReorder: () => void;
  onNavigate?: () => void;
  /** False when the caller pins the toggle itself, as the phone sheet does. */
  showReorderControl?: boolean;
  folded?: boolean;
}) {
  const handedness = useThumbHandedness();
  const visible = visibleNavOrder(order, available);
  const base = `/s/${spaceId}`;
  return (
    <>
      <ul
        className={cn(
          folded
            ? "flex flex-col gap-1"
            : "mt-2 grid grid-cols-[minmax(0,1fr)] gap-1.5 rounded-[26px] pointer-coarse:rounded-[30px] bg-inset p-2",
        )}
      >
        <li
          className={cn(
            "flex min-w-0 items-center gap-1",
            folded
              ? "justify-center"
              : "rounded-full transition-colors",
          )}
        >
          <Link
            to="/"
            title={folded ? "All spaces" : undefined}
            onClick={onNavigate}
            className={cn(
              folded
                ? cn(railItem(false, true), "mx-auto")
                : "glass flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-full py-2 pl-3 pr-3 text-[14px] text-muted transition-colors hover:bg-raised/70 hover:text-ink pointer-coarse:min-h-11",
            )}
          >
            <LayoutGrid aria-hidden size={14} className="shrink-0 text-faint" />
            <span className={folded ? "sr-only" : "truncate"}>All spaces</span>
          </Link>
        </li>
        {visible.map((key, index) => {
          const item = NAV_DESTINATIONS[key];
          const Icon = item.icon;
          const to = item.path ? `${base}/${item.path}` : base;
          // Today keeps the seal across its days; every other destination is
          // its own page, so an exact match is the whole test.
          const active = navLinkActive(key, to, pathname, journalOpen);
          return (
            <li
              key={key}
              className={cn(
                "flex min-w-0 items-center gap-1",
                folded
                  ? "justify-center"
                  : cn(
                      "rounded-full transition-colors",
                      active ? "bg-accent-wash" : "",
                    ),
              )}
            >
              <Link
                to={to}
                aria-current={active ? "page" : undefined}
                title={folded ? item.label : undefined}
                onClick={onNavigate}
                className={cn(
                  folded
                    ? cn(railItem(active, true), "mx-auto")
                    : cn(
                        "glass flex min-h-9 min-w-0 flex-1 items-center justify-between gap-2 rounded-full py-2 pl-3 pr-2 text-[14px] transition-colors hover:bg-raised/70 pointer-coarse:min-h-11",
                        active ? "bg-accent-wash text-accent-on-wash" : "text-muted hover:text-ink",
                      ),
                )}
              >
                <span className={cn(folded ? "flex items-center" : "flex min-w-0 items-center gap-2")}>
                  <Icon
                    aria-hidden
                    size={14}
                    className={cn("shrink-0", active ? "text-accent" : "text-faint")}
                  />
                  <span className={folded ? "sr-only" : "truncate"}>{item.label}</span>
                </span>
                {key === "schedule" && overdue > 0 && !reordering && !folded ? (
                  <span
                    className="shrink-0 rounded-full border border-danger px-1.5 text-[11px] tnum text-danger"
                    title={`${overdue} overdue`}
                  >
                    <span aria-hidden>{overdue}</span>
                    <span className="sr-only"> {overdue} overdue</span>
                  </span>
                ) : null}
              </Link>
              {reordering ? (
                <span className="flex shrink-0 items-center">
                  <button
                    type="button"
                    aria-label={`Move ${item.label} up`}
                    aria-disabled={held || index === 0 || undefined}
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-full text-faint transition-colors hover:bg-raised hover:text-ink pointer-coarse:h-11 pointer-coarse:w-11",
                      (held || index === 0) &&
                        "cursor-not-allowed opacity-30 hover:bg-transparent hover:text-faint",
                    )}
                    onClick={() => {
                      if (!held && index > 0) onMove(key, -1);
                    }}
                  >
                    <ChevronUp aria-hidden size={13} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${item.label} down`}
                    aria-disabled={held || index === visible.length - 1 || undefined}
                    className={cn(
                      "inline-flex h-8 w-8 items-center justify-center rounded-full text-faint transition-colors hover:bg-raised hover:text-ink pointer-coarse:h-11 pointer-coarse:w-11",
                      (held || index === visible.length - 1) &&
                        "cursor-not-allowed opacity-30 hover:bg-transparent hover:text-faint",
                    )}
                    onClick={() => {
                      if (!held && index < visible.length - 1) onMove(key, 1);
                    }}
                  >
                    <ChevronDown aria-hidden size={13} />
                  </button>
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      {showReorderControl === false || folded ? null : (
        <div
          className={cn(
            "mt-2 flex",
            handedness === "left" ? "justify-start" : "justify-end",
          )}
        >
          <button
            type="button"
            aria-pressed={reordering}
            className="label inline-flex items-center gap-1.5 py-1 text-faint transition-colors hover:text-accent pointer-coarse:min-h-11 pointer-coarse:content-center"
            onClick={onToggleReorder}
          >
            {reordering ? (
              <Check aria-hidden size={13} />
            ) : (
              <ArrowUpDown aria-hidden size={13} />
            )}
            {reordering ? "Done" : "Reorder"}
          </button>
        </div>
      )}
    </>
  );
}
