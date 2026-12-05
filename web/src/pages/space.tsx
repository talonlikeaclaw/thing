import { ArrowRight, Plus } from "lucide-react";
import { Link, useParams } from "react-router";

import { useMe, useSpace, useSpaceActivity, useSpaceGraph, useTypes } from "@/api/queries";
import type { ActivityEntry, TypeSummary } from "@/api/types";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { InlineError } from "@/components/error-state";
import { usePageFooter } from "@/components/page-footer";
import { useQuickCapture } from "@/components/quick-capture";
import { NAV_DESTINATIONS, useNavOrder } from "@/components/space-nav";
import { SpaceGraph } from "@/components/space-graph";
import { ThingIcon } from "@/components/thing-icon";
import { Button } from "@/components/ui/controls";
import { PageHeader } from "@/components/ui/page";
import { cn } from "@/lib/cn";
import { isDayTitle } from "@/lib/daily";
import { shortId } from "@/lib/display";
import { relativeTime, typeLabel } from "@/lib/format";
import { navAvailability, visibleNavOrder, type NavLink } from "@/lib/nav-order";
import { useRouteMeta } from "@/lib/route";
import { keyFromName } from "@/lib/schema";

/** The margin is a glance at the space, not its audit log. */
const MARGIN_ACTIVITY = 5;
/** Fields named in one margin line before the rest become a count. */
const NAMED_CHANGES = 3;

/**
 * `/s/:spaceId` — the space cover sheet: a masthead that names the space and
 * states its size, the type ledger that is the page, the recent timeline in the
 * margin where there is one, and a colophon naming the files behind it.
 */
export function SpacePage() {
  const { spaceId } = useParams();
  const space = useSpace(spaceId);
  const types = useTypes(spaceId);
  const activity = useSpaceActivity(spaceId);
  const graph = useSpaceGraph(spaceId, true);
  const capture = useQuickCapture();
  const me = useMe();
  const [navOrder] = useNavOrder(me.data?.id, spaceId ?? "");

  useRouteMeta(space.data?.name ?? "Space");

  const detail = space.data;
  // The colophon is the space's, but the page has one footer rule: it joins the
  // shell's changelog line instead of printing a second footer above it.
  usePageFooter(() =>
    detail ? (
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
        <p className="font-mono text-[11px] text-faint">
          space.yml · {detail.timezone} · {shortId(detail.id)}
        </p>
        <Link
          to={`/s/${detail.id}/settings`}
          className="label inline-flex items-center py-1 text-faint transition-colors hover:text-accent pointer-coarse:min-h-11"
        >
          Settings
        </Link>
      </div>
    ) : null,
  );
  if (!detail) {
    return <p className="text-[13px] text-muted">Reading the space…</p>;
  }
  const canEdit = detail.role !== "viewer";
  const typeList = types.data ?? [];
  const written = activity.data?.entries ?? [];
  const shown = written.slice(0, MARGIN_ACTIVITY);
  const typeNames = new Map(typeList.map((type) => [type.key, type.name]));
  const recordCount = typeList.reduce((total, type) => total + type.object_count, 0);
  const summary = [
    `${typeList.length} ${typeList.length === 1 ? "type" : "types"}`,
    `${recordCount} ${recordCount === 1 ? "record" : "records"}`,
    `${detail.members.length} ${detail.members.length === 1 ? "member" : "members"}`,
  ].join(" · ");
  // The cover's quick-nav is the rail's own list in the reader's own order:
  // a destination the rail hides is hidden here too.
  const dated = Boolean(detail.daily_type) || typeList.some((type) => type.schedule);
  const destinations = visibleNavOrder(
    navOrder,
    navAvailability({ dailyType: Boolean(detail.daily_type), dated }),
  ).filter((link) => link !== "overview");

  return (
    <div className="settle">
      <Breadcrumbs
        items={[{ label: "All spaces", to: "/" }, { label: detail.name }]}
      />
      <PageHeader
        title={detail.name}
        icon={
          <span className="glass grid size-12 shrink-0 place-items-center rounded-[16px]">
            <ThingIcon icon={detail.icon} name={detail.name} size="lg" />
          </span>
        }
        line={summary}
        meta={detail.role === "viewer" ? "viewer" : undefined}
        actions={
          canEdit ? (
            <Button key="capture" onClick={() => capture.open()}>
              Capture a record
            </Button>
          ) : undefined
        }
        panel={
          destinations.length > 0 ? (
            <OverviewNav spaceId={detail.id} destinations={destinations} />
          ) : undefined
        }
      />

      {/* One grid from the cover's first rule down: the ledger and the graph
          share the 8-column body, the activity timeline holds the 4-column
          margin beside both. `items-start` keeps each column as tall as its
          own rows instead of stretching it to its neighbour. */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-12 xl:items-start xl:gap-6">
        <section
          aria-labelledby="space-types"
          // Without a margin the body keeps the full sheet, rather than
          // leaving a third of the page empty beside it.
          className={cn(
            "xl:col-span-8 xl:col-start-1 xl:row-start-1",
            activity.isSuccess && written.length === 0 && "xl:col-span-12",
          )}
        >
          <div className="h-full rounded-card-lg border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3 pb-3">
            <h2 id="space-types" className="label text-faint">
              Types
            </h2>
            <span className="label tnum text-faint">{typeList.length}</span>
          </div>

          {typeList.length === 0 ? (
            <Onboarding spaceId={detail.id} canEdit={canEdit} />
          ) : (
            <ul className="mt-2 grid gap-1.5 rounded-[20px] bg-inset p-2">
              {typeList.map((type) => (
                <TypeRow key={type.key} spaceId={detail.id} type={type} />
              ))}
              {canEdit ? (
                <li className="rounded-[12px] bg-surface">
                  <Link
                    to={`/s/${detail.id}/schema?new=type`}
                    className="flex min-h-11 items-center gap-2 px-2.5 py-2.5 text-[13px] text-muted transition-colors hover:text-accent"
                  >
                    <Plus aria-hidden size={14} className="shrink-0" />
                    New type
                  </Link>
                </li>
              ) : null}
            </ul>
          )}
          </div>
        </section>

        {/* The margin reports what the space itself recorded. A space nothing
            has been written to yet shows no column rather than an empty
            heading, so the ledger keeps the full width. */}
        {activity.isSuccess && written.length === 0 ? null : (
          <aside
            aria-labelledby="space-activity"
            className="glass rounded-card-lg p-5 xl:col-span-4 xl:col-start-9 xl:row-span-2 xl:row-start-1"
          >
            <div className="flex items-baseline justify-between gap-3 pb-3">
              <h2 id="space-activity" className="label text-faint">
                Activity
              </h2>
              {shown.length > 0 ? (
                <span className="label tnum text-faint">{shown.length}</span>
              ) : null}
            </div>
            {activity.isPending ? (
              <p className="border-t rule pt-3 text-[13px] text-muted">Reading activity…</p>
            ) : activity.isError ? (
              <div className="border-t rule pt-3">
                <InlineError error={activity.error} onRetry={() => void activity.refetch()} />
              </div>
            ) : (
              <ul className="mt-2 grid gap-1.5 rounded-[20px] bg-inset p-2">
                {shown.map((entry) => (
                  <li key={entry.id} className="rounded-[12px] bg-surface">
                    <Link
                      to={
                        entry.type === detail.daily_type && isDayTitle(entry.title)
                          ? `/s/${detail.id}/daily/${entry.title}`
                          : `/s/${detail.id}/o/${entry.id}`
                      }
                      className="group flex min-h-11 flex-col gap-0.5 rounded-[12px] px-2.5 py-2.5 transition-colors hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-[14px]">
                        {entry.icon ? <ThingIcon icon={entry.icon} size="sm" /> : null}
                        <span className="truncate group-hover:text-accent">{entry.title}</span>
                      </span>
                      <span className="font-mono text-[length:var(--text-label)] text-faint">
                        {typeLabel(typeList, entry.type)} · {relativeTime(entry.at)}
                      </span>
                      <span className="font-mono text-[length:var(--text-label)] text-muted">
                        {changeSummary(entry)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        )}

        <section
          aria-labelledby="space-graph"
          className={cn(
            "rounded-card-lg border border-line bg-surface p-5 sm:p-6 xl:col-span-8 xl:col-start-1 xl:row-start-2",
            activity.isSuccess && written.length === 0 && "xl:col-span-12",
          )}
        >
          <div className="flex items-baseline justify-between gap-3 pb-3">
            <h2 id="space-graph" className="label text-faint">
              Graph
            </h2>
            {graph.data ? (
              <span className="label tnum text-faint">
                {graph.data.nodes.length} {graph.data.nodes.length === 1 ? "record" : "records"}
              </span>
            ) : null}
          </div>
          {graph.isError ? (
            <InlineError error={graph.error} onRetry={() => void graph.refetch()} />
          ) : graph.data ? (
            <div className="rounded-[16px] bg-inset p-2 sm:p-3">
              <SpaceGraph
                spaceId={detail.id}
                nodes={graph.data.nodes}
                edges={graph.data.edges}
                typeNames={typeNames}
              />
            </div>
          ) : (
            <p className="text-[13px] text-muted">Drawing the space…</p>
          )}
        </section>
      </div>

    </div>
  );
}

/**
 * The cover's destinations: the rail's links in the reader's saved order. A
 * phone reads two per row; a wide screen reads four, so the grid is two rows
 * under the title. The page's capture stays the header's one primary action.
 */
function OverviewNav({
  spaceId,
  destinations,
}: {
  spaceId: string;
  destinations: NavLink[];
}) {
  return (
    <div className="rounded-[28px] pointer-coarse:rounded-[30px] bg-inset p-2">
      <div className="flex flex-wrap gap-1.5">
        {destinations.map((key) => {
          const item = NAV_DESTINATIONS[key];
          const Icon = item.icon;
          const to = item.path ? `/s/${spaceId}/${item.path}` : `/s/${spaceId}`;
          return (
            <Button
              key={key}
              variant="glass"
              className="min-w-0 flex-1 basis-[calc(50%-0.375rem)] justify-start px-3 sm:basis-[calc(25%-0.375rem)]"
              render={<Link to={to} />}
            >
            <Icon aria-hidden size={14} className="shrink-0 text-faint" />
            <span className="truncate">
              {item.short ? (
                <>
                  <span className="md:hidden">{item.short}</span>
                  <span className="hidden md:inline">{item.label}</span>
                </>
              ) : (
                item.label
              )}
            </span>
          </Button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * What one write changed, in the product's own words. Known keys read as
 * words; a property keeps the key its owner gave it, which is the same spelling
 * the schema editor and the record's history use.
 */
function changeSummary(entry: ActivityEntry): string {
  if (entry.action === "create") {
    return "created";
  }
  if (entry.action === "complete") {
    return "completed";
  }
  if (entry.action === "restore") {
    return "restored";
  }
  if (entry.action === "delete") {
    return "trashed";
  }
  const keys = entry.changed.filter((key) => key !== "icon");
  if (keys.length === 0) {
    return "saved";
  }
  // A bare key reads as a stray token in the margin; the verb makes the line a
  // sentence about what happened, not a field name that leaked out.
  const named = keys.slice(0, NAMED_CHANGES).join(" · ");
  const rest = keys.length > NAMED_CHANGES ? ` +${keys.length - NAMED_CHANGES}` : "";
  return `changed ${named}${rest}`;
}

function TypeRow({ spaceId, type }: { spaceId: string; type: TypeSummary }) {
  // The key is minted from the name, so it usually repeats the name in another
  // alphabet; it earns the column only once the two actually differ. The count
  // says `records` for the same reason: `4 chores` under a row already called
  // Chore names the type a second time.
  const keyIsName = type.key === keyFromName(type.name);
  const records = `${type.object_count} ${type.object_count === 1 ? "record" : "records"}`;
  return (
    <li className="rounded-[12px] bg-surface">
      <Link
        to={`/s/${spaceId}/t/${type.key}`}
        className="group grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[12px] px-2.5 py-2.5 transition-colors hover:bg-raised/40 pointer-coarse:min-h-12"
      >
        <ThingIcon icon={type.icon} name={type.name} size="md" />
        <span className="grid min-w-0 gap-0.5">
          <span className="truncate text-[15px] font-medium group-hover:text-accent">
            {type.name}
          </span>
          {keyIsName ? null : (
            <span className="truncate font-mono text-[length:var(--text-label)] tracking-[0.09em] text-faint uppercase sm:hidden">
              {type.key}
            </span>
          )}
        </span>
        <span className="flex items-baseline gap-3">
          {keyIsName ? null : (
            <span className="hidden w-20 shrink-0 font-mono text-[length:var(--text-label)] tracking-[0.09em] text-faint uppercase sm:inline">
              {type.key}
            </span>
          )}
          <span className="tnum shrink-0 text-[13px] text-muted">{records}</span>
          <ArrowRight
            aria-hidden
            size={14}
            className="shrink-0 text-faint transition-colors group-hover:text-accent"
          />
        </span>
      </Link>
    </li>
  );
}

function Onboarding({ spaceId, canEdit }: { spaceId: string; canEdit: boolean }) {
  return (
    <div className="mt-2 rounded-[20px] bg-inset p-2">
      <div className="grid gap-2 rounded-[12px] bg-surface px-3 py-3">
        <h3 className="text-[17px] font-medium">Start with a type</h3>
        <p className="max-w-[58ch] text-[13px] text-muted">
          A type is a table. Its properties are columns; its records are rows.
        </p>
        <ol className="grid max-w-[58ch] list-decimal gap-1 pl-5 text-[13px] text-muted marker:text-faint">
          <li>Create a type for what you keep track of.</li>
          <li>Add the properties you want to record.</li>
          <li>Add records to fill the table.</li>
        </ol>
        {canEdit ? (
          <div className="mt-2 grid gap-2">
            <Button
              className="w-fit"
              render={<Link to={`/s/${spaceId}/schema?new=type`} />}
            >
              Create your first type
            </Button>
            <p className="text-data text-faint">
              CSV import appears on a type page once a type exists.
            </p>
          </div>
        ) : (
          <p className="mt-2 text-[13px] text-muted">Ask an owner to create the first type.</p>
        )}
      </div>
    </div>
  );
}
