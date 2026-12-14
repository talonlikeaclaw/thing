import { Dialog } from "@base-ui/react/dialog";
import { Plus, TextSearch, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import {
  useCreateQuery,
  useDeleteQuery,
  useProperties,
  useQueryResults,
  useSavedQueries,
  useSpace,
  useTypeDetails,
  useTypes,
  useUpdateQuery,
} from "@/api/queries";
import type {
  Filter,
  PropertyDef,
  QueryDef,
  Sort,
  SortDirection,
  TypeSummary,
} from "@/api/types";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ErrorState } from "@/components/error-state";
import { FilterConditions } from "@/components/filter-conditions";
import { ThingIcon } from "@/components/thing-icon";
import { Button, FormError, TextField } from "@/components/ui/controls";
import { EmptyState, PageHeader, SectionRule } from "@/components/ui/page";
import {
  SheetCloseButton,
  SheetHeader,
  SheetPopup,
  SheetTitle,
  SheetViewport,
} from "@/components/ui/sheet";
import { formatDate, readError } from "@/lib/display";
import { completeFilter } from "@/lib/filter";
import { plural } from "@/lib/format";
import { QUERY_SORT_COLUMNS, emptyQueryFilter, queryFilterType } from "@/lib/query-builder";
import { useRouteMeta } from "@/lib/route";
import { todayIn } from "@/lib/timezone";

/**
 * `/s/:spaceId/queries` and `/s/:spaceId/queries/:queryKey` — the saved
 * cross-type queries, their editor and the merged rows each one reads.
 */
export function QueriesPage() {
  const { spaceId, queryKey } = useParams();
  const space = useSpace(spaceId);
  const types = useTypes(spaceId);
  const properties = useProperties(spaceId);
  const queries = useSavedQueries(spaceId);

  useRouteMeta("Queries");

  if (space.isPending || types.isPending || properties.isPending || queries.isPending) {
    return <p className="text-[13px] text-muted">Reading queries…</p>;
  }

  const error = space.error ?? types.error ?? properties.error ?? queries.error;
  if (error) {
    return (
      <ErrorState
        error={error}
        subject="Queries"
        onRetry={() => {
          void space.refetch();
          void types.refetch();
          void properties.refetch();
          void queries.refetch();
        }}
      />
    );
  }

  const detail = space.data;
  const typeList = types.data;
  const propertyList = properties.data;
  const saved = queries.data;
  if (!detail || !typeList || !propertyList || !saved) {
    return <p className="text-[13px] text-muted">Reading queries…</p>;
  }

  const current = queryKey ? saved.find((query) => query.key === queryKey) : undefined;
  const typeNames = new Map(typeList.map((type) => [type.key, type.name]));
  const canEdit = detail.role !== "viewer";
  const crumbs = [
    { label: detail.name, to: `/s/${detail.id}` },
    { label: "Queries", to: `/s/${detail.id}/queries` },
    ...(queryKey ? [{ label: current?.name ?? queryKey }] : []),
  ];

  return (
    <div className="settle">
      <Breadcrumbs items={crumbs} />
      {queryKey && !current ? (
        <EmptyState
          sentence="This query is not in the space. It may have been deleted or renamed."
          action={
            <Link
              to={`/s/${detail.id}/queries`}
              className="inline-flex w-fit items-center text-[13px] text-accent underline decoration-accent/50 underline-offset-2 hover:decoration-accent pointer-coarse:min-h-11"
            >
              All queries
            </Link>
          }
        />
      ) : queryKey && current ? (
        <QueryDetail
          spaceId={detail.id}
          timezone={detail.timezone}
          types={typeList}
          typeNames={typeNames}
          properties={propertyList}
          query={current}
          canEdit={canEdit}
        />
      ) : (
        <QueryIndex
          spaceId={detail.id}
          types={typeList}
          typeNames={typeNames}
          properties={propertyList}
          queries={saved}
          canEdit={canEdit}
        />
      )}
    </div>
  );
}

function TypeChip({
  spaceId,
  typeKey,
  typeName,
}: {
  spaceId: string;
  typeKey: string;
  typeName: string;
}) {
  return (
    <Link
      to={`/s/${spaceId}/t/${typeKey}`}
      className="inline-flex min-h-6 items-center rounded-full border border-line px-2 font-mono text-[11px] text-muted transition-colors hover:border-line-strong hover:text-ink pointer-coarse:min-h-9"
    >
      {typeName}
    </Link>
  );
}

function QueryIndex({
  spaceId,
  types,
  typeNames,
  properties,
  queries,
  canEdit,
}: {
  spaceId: string;
  types: TypeSummary[];
  typeNames: Map<string, string>;
  properties: PropertyDef[];
  queries: QueryDef[];
  canEdit: boolean;
}) {
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader
        title="Queries"
        line={`${queries.length} saved ${queries.length === 1 ? "query" : "queries"}`}
        sentence="A query reads the types you name, keeps one filter and sorts the combined rows."
        actions={
          canEdit ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden size={14} />
              New query
            </Button>
          ) : undefined
        }
      />

      {queries.length === 0 ? (
        <EmptyState
          className="mt-4"
          sentence="No saved queries yet. A query answers the same question across several types."
        />
      ) : (
        <ul className="mt-4 grid gap-1.5 rounded-card-lg border border-line bg-surface p-2">
          {queries.map((query) => (
            <li key={query.key} className="rounded-[14px] bg-inset px-3 py-2.5">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <TextSearch aria-hidden size={15} className="shrink-0 self-center text-faint" />
                <Link
                  to={`/s/${spaceId}/queries/${query.key}`}
                  className="min-w-0 truncate text-[15px] font-medium text-ink transition-colors hover:text-accent"
                >
                  {query.name}
                </Link>
                <span className="font-mono text-[11px] tnum text-faint">
                  {plural(query.types.length, "type")} ·{" "}
                  {plural(query.filter.conditions.length, "condition")}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-[1.6rem]">
                {query.types.map((key) => (
                  <TypeChip
                    key={key}
                    spaceId={spaceId}
                    typeKey={key}
                    typeName={typeNames.get(key) ?? key}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}

      {creating ? (
        <QueryEditorSheet
          spaceId={spaceId}
          types={types}
          properties={properties}
          query={null}
          onClose={() => setCreating(false)}
        />
      ) : null}
    </>
  );
}

function QueryDetail({
  spaceId,
  timezone,
  types,
  typeNames,
  properties,
  query,
  canEdit,
}: {
  spaceId: string;
  timezone: string;
  types: TypeSummary[];
  typeNames: Map<string, string>;
  properties: PropertyDef[];
  query: QueryDef;
  canEdit: boolean;
}) {
  const [limit, setLimit] = useState(100);
  const [editing, setEditing] = useState(false);
  const results = useQueryResults(spaceId, query.key, limit);

  if (results.isPending) {
    return <p className="text-[13px] text-muted">Reading the query…</p>;
  }
  if (results.error) {
    return (
      <ErrorState error={results.error} subject="Query" onRetry={() => void results.refetch()} />
    );
  }
  const data = results.data;
  if (!data) {
    return <p className="text-[13px] text-muted">Reading the query…</p>;
  }

  return (
    <>
      <PageHeader
        title={query.name}
        line={`${plural(data.total, "record")} · ${query.types
          .map((key) => typeNames.get(key) ?? key)
          .join(", ")}`}
        actions={
          canEdit ? (
            <Button variant="glass" onClick={() => setEditing(true)}>
              Edit query
            </Button>
          ) : undefined
        }
      />

      <SectionRule className="mt-6" title="Results" count={plural(data.total, "record")} />

      {data.objects.length === 0 ? (
        <EmptyState inline className="mt-3" sentence="No records match this query yet." />
      ) : (
        <ul className="mt-3 grid gap-1.5 rounded-card-lg border border-line bg-surface p-2">
          {data.objects.map((object) => (
            <li
              key={object.id}
              className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 rounded-[12px] bg-inset px-3 py-2.5"
            >
              {object.icon ? <ThingIcon icon={object.icon} size="sm" /> : null}
              <Link
                to={`/s/${spaceId}/o/${object.id}`}
                className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink transition-colors hover:text-accent"
              >
                {object.title}
              </Link>
              <TypeChip
                spaceId={spaceId}
                typeKey={object.type}
                typeName={typeNames.get(object.type) ?? object.type}
              />
              <span className="font-mono text-[11px] tnum text-faint">
                {formatDate(object.updated_at, timezone)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {data.has_more ? (
        limit < 500 ? (
          <Button
            variant="ghost"
            className="mt-3"
            loading={results.isFetching}
            onClick={() => setLimit((current) => Math.min(current + 100, 500))}
          >
            Show more
          </Button>
        ) : (
          <p className="mt-3 text-[13px] text-muted">
            Showing the first 500 records. Narrow the conditions to see the rest.
          </p>
        )
      ) : null}

      {editing ? (
        <QueryEditorSheet
          spaceId={spaceId}
          types={types}
          properties={properties}
          query={query}
          onClose={() => setEditing(false)}
        />
      ) : null}
    </>
  );
}

function QueryEditorSheet({
  spaceId,
  types,
  properties,
  query,
  onClose,
}: {
  spaceId: string;
  types: TypeSummary[];
  properties: PropertyDef[];
  query: QueryDef | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const space = useSpace(spaceId);
  const [name, setName] = useState(query?.name ?? "");
  const [typeKeys, setTypeKeys] = useState<string[]>(query?.types ?? []);
  const [filter, setFilter] = useState<Filter>(query?.filter ?? emptyQueryFilter());
  const [sorts, setSorts] = useState<Sort[]>(query?.sorts ?? []);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const create = useCreateQuery(spaceId);
  const update = useUpdateQuery(spaceId);
  const remove = useDeleteQuery(spaceId);

  const presentKeys = typeKeys.filter((key) => types.some((type) => type.key === key));
  const missingKeys = typeKeys.filter((key) => !types.some((type) => type.key === key));
  const details = useTypeDetails(spaceId, presentKeys, presentKeys.length > 0);
  const loaded =
    presentKeys.length > 0 &&
    presentKeys.every((key) => details.details.some((detail) => detail.key === key));
  const filterType = useMemo(
    () => (loaded ? queryFilterType(details.details, properties) : undefined),
    [loaded, details.details, properties],
  );
  const today = todayIn(space.data?.timezone ?? "UTC");
  const pending = create.isPending || update.isPending || remove.isPending;
  const failure = create.error ?? update.error ?? remove.error;

  function toggleType(key: string) {
    setTypeKeys((current) =>
      current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
    );
  }

  function save() {
    const trimmed = name.trim();
    if (trimmed === "" || typeKeys.length === 0) {
      return;
    }
    const input = {
      name: trimmed,
      types: typeKeys,
      filter: completeFilter(filter),
      sorts,
    };
    if (query) {
      update.mutate({ key: query.key, ...input }, { onSuccess: onClose });
      return;
    }
    create.mutate(input, {
      onSuccess: (created) => {
        onClose();
        navigate(`/s/${spaceId}/queries/${created.key}`);
      },
    });
  }

  function deleteQuery() {
    if (!query) {
      return;
    }
    remove.mutate(query.key, {
      onSuccess: () => {
        onClose();
        navigate(`/s/${spaceId}/queries`);
      },
    });
  }

  const used = new Set(sorts.map((sort) => sort.property));
  const nextSort = QUERY_SORT_COLUMNS.find((column) => !used.has(column.key));

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 scrim" />
        <SheetViewport>
          <SheetPopup className="sm:w-[42rem]">
            <SheetHeader>
              <SheetTitle className="min-w-0 flex-1 truncate">
                {query ? "Edit query" : "New query"}
              </SheetTitle>
              <SheetCloseButton label="Close query editor" />
            </SheetHeader>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--space-4)] py-[var(--space-3)]">
              <FormError message={failure ? readError(failure) : null} />

              <div className="mt-2">
                <TextField
                  label="Name"
                  name="query-name"
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>

              <fieldset className="mt-4">
                <legend className="label">Types</legend>
                <p className="mt-1 text-[13px] text-muted">
                  A query reads every type you check. Conditions must fit each one.
                </p>
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {missingKeys.map((key) => (
                    <li key={`missing:${key}`}>
                      <label className="flex min-h-10 items-center gap-2.5 rounded-[10px] bg-surface px-2.5 text-[13px] text-ink pointer-coarse:min-h-11">
                        <span className="min-w-0 flex-1 truncate font-mono">{key}</span>
                        <span className="label shrink-0 text-danger">missing</span>
                        <input
                          type="checkbox"
                          className="h-4 w-4 shrink-0 accent-accent"
                          checked
                          onChange={() => toggleType(key)}
                        />
                      </label>
                    </li>
                  ))}
                  {types.map((type) => (
                    <li key={type.key}>
                      <label className="flex min-h-10 items-center gap-2.5 rounded-[10px] bg-surface px-2.5 text-[13px] text-ink pointer-coarse:min-h-11">
                        <ThingIcon icon={type.icon} name={type.name} size="sm" />
                        <span className="min-w-0 flex-1 truncate">{type.name}</span>
                        <input
                          type="checkbox"
                          className="h-4 w-4 shrink-0 accent-accent"
                          checked={typeKeys.includes(type.key)}
                          onChange={() => toggleType(type.key)}
                        />
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>

              <fieldset className="mt-4">
                <legend className="label">Conditions</legend>
                {typeKeys.length === 0 ? (
                  <p className="mt-1 text-[13px] text-muted">
                    Choose at least one type to filter its records.
                  </p>
                ) : presentKeys.length === 0 ? (
                  <p className="mt-1 text-[13px] text-muted">
                    This query names only types the space no longer has. Remove one above to
                    edit its conditions.
                  </p>
                ) : !loaded ? (
                  <p className="mt-1 text-[13px] text-muted">Reading the selected types…</p>
                ) : filterType ? (
                  <div className="mt-2">
                    <FilterConditions
                      spaceId={spaceId}
                      type={filterType}
                      properties={properties}
                      filter={filter}
                      today={today}
                      onChange={setFilter}
                      empty="Every record passes until you add a condition."
                    />
                  </div>
                ) : null}
              </fieldset>

              <fieldset className="mt-4">
                <legend className="label">Order</legend>
                <p className="mt-1 text-[13px] text-muted">
                  Rows sort by title or last update. With no sort they keep the newest first.
                </p>
                {sorts.length === 0 ? (
                  <p className="mt-2 text-[13px] text-muted">Newest updated first.</p>
                ) : (
                  <ul className="mt-2 grid gap-1.5">
                    {sorts.map((sort, index) => (
                      <li
                        key={`${sort.property}-${index}`}
                        className="flex flex-wrap items-center gap-1.5 rounded-[10px] bg-surface p-1.5"
                      >
                        <select
                          aria-label="Sort property"
                          className="h-8 min-w-0 flex-1 rounded-[8px] border border-line-interactive/70 bg-raised/40 px-2 text-data text-ink pointer-coarse:h-11 pointer-coarse:text-[16px]"
                          value={sort.property}
                          onChange={(event) =>
                            setSorts((current) =>
                              current.map((entry, at) =>
                                at === index
                                  ? { ...entry, property: event.target.value }
                                  : entry,
                              ),
                            )
                          }
                        >
                          {QUERY_SORT_COLUMNS.map((column) => (
                            <option key={column.key} value={column.key}>
                              {column.label}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Sort direction"
                          className="h-8 shrink-0 rounded-[8px] border border-line-interactive/70 bg-raised/40 px-2 text-data text-ink pointer-coarse:h-11 pointer-coarse:text-[16px]"
                          value={sort.direction}
                          onChange={(event) =>
                            setSorts((current) =>
                              current.map((entry, at) =>
                                at === index
                                  ? {
                                      ...entry,
                                      direction: event.target.value as SortDirection,
                                    }
                                  : entry,
                              ),
                            )
                          }
                        >
                          <option value="asc">Ascending</option>
                          <option value="desc">Descending</option>
                        </select>
                        <button
                          type="button"
                          aria-label="Remove sort"
                          className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-faint transition-colors hover:bg-raised hover:text-ink pointer-coarse:size-11"
                          onClick={() =>
                            setSorts((current) => current.filter((_, at) => at !== index))
                          }
                        >
                          <X aria-hidden size={13} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  className="mt-1 min-h-8 px-2 text-data pointer-coarse:min-h-11"
                  disabled={!nextSort}
                  onClick={() => {
                    if (nextSort) {
                      setSorts((current) => [
                        ...current,
                        { property: nextSort.key, direction: "asc" },
                      ]);
                    }
                  }}
                >
                  <Plus aria-hidden size={13} />
                  Add sort
                </Button>
              </fieldset>
            </div>

            <div className="shrink-0 border-t rule px-[var(--space-4)] py-[var(--space-3)] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {query ? (
                confirmingDelete ? (
                  <div
                    role="group"
                    aria-label="Confirm deleting the query"
                    className="mb-2 flex flex-wrap items-center gap-2"
                  >
                    <p className="min-w-0 flex-1 text-[13px] text-muted">
                      Delete {query.name}? The records stay; only the query goes.
                    </p>
                    <Button
                      variant="destructive"
                      className="min-h-8 px-3 text-[13px] pointer-coarse:min-h-11"
                      loading={remove.isPending}
                      onClick={deleteQuery}
                    >
                      Delete
                    </Button>
                    <Button
                      variant="ghost"
                      className="min-h-8 px-3 text-[13px] pointer-coarse:min-h-11"
                      onClick={() => setConfirmingDelete(false)}
                    >
                      Keep query
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="destructive"
                    className="mb-2 min-h-8 px-3 text-[13px] pointer-coarse:min-h-11"
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <Trash2 aria-hidden size={13} />
                    Delete query
                  </Button>
                )
              ) : null}
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button variant="ghost" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  loading={pending}
                  disabled={name.trim() === "" || typeKeys.length === 0}
                  onClick={save}
                >
                  {query ? "Save query" : "Create query"}
                </Button>
              </div>
            </div>
          </SheetPopup>
        </SheetViewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
