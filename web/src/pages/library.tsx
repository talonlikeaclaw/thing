import { FileText, Images } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";

import {
  useLibrary,
  useMatchingRecordIds,
  useProperties,
  useRelationChoices,
  useSpace,
  useType,
  useTypes,
} from "@/api/queries";
import type {
  LibraryItem,
  LibraryRecord,
  PropertyDef,
  TypeSummary,
} from "@/api/types";
import { AgendaSwitch } from "@/components/agenda/switch";
import { AGENDA_SEGMENT, AGENDA_TOOLBAR_GLASS } from "@/components/agenda/toolbar";
import { TypeFilter } from "@/components/agenda/type-filter";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ErrorState } from "@/components/error-state";
import { ThumbRow } from "@/components/handedness";
import { ImageLightbox } from "@/components/image-lightbox";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { cn } from "@/lib/cn";
import { columnChoices } from "@/lib/filter";
import { formatBytes } from "@/lib/format";
import { fileUrl, thumbnailUrl } from "@/lib/files";
import {
  EMPTY_LIBRARY_FILTER,
  filterByMatchedRecords,
  filterLibrary,
  isFilterableFormat,
  propertyCondition,
  sortLibrary,
  type FilterableFormat,
  type LibraryKind,
  type LibrarySort,
} from "@/lib/library";
import { useRouteMeta } from "@/lib/route";

const KINDS: { value: LibraryKind; label: string }[] = [
  { value: "all", label: "All" },
  { value: "image", label: "Photos" },
  { value: "file", label: "Files" },
];

const SORTS: { value: LibrarySort; label: string }[] = [
  { value: "recent", label: "Recent" },
  { value: "name", label: "Name" },
  { value: "size", label: "Size" },
];

const SEARCH =
  "h-9 min-w-0 rounded-full border border-line bg-surface/70 px-3 text-[13px] text-ink transition-colors placeholder:text-faint hover:border-line-strong focus:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent pointer-coarse:h-11 pointer-coarse:text-[16px]";

/**
 * `/s/:spaceId/library` — every file and photo the space stores, one card per
 * path, each naming the records that use it. Owner and viewer read the same
 * list; only Settings collects unused bytes.
 */
export function LibraryPage() {
  const { spaceId } = useParams();
  const space = useSpace(spaceId);
  const library = useLibrary(spaceId);
  const types = useTypes(spaceId);

  useRouteMeta("Library");

  if (space.isPending || library.isPending || types.isPending) {
    return <p className="text-[13px] text-muted">Reading the library…</p>;
  }

  const error = space.error ?? library.error ?? types.error;
  if (error) {
    return (
      <ErrorState
        error={error}
        subject="Library"
        onRetry={() => {
          void space.refetch();
          void library.refetch();
          void types.refetch();
        }}
      />
    );
  }

  const detail = space.data;
  const data = library.data;
  const typeList = types.data;
  if (!detail || !data || !typeList) {
    return <p className="text-[13px] text-muted">Reading the library…</p>;
  }

  return (
    <div className="settle">
      <Breadcrumbs
        items={[{ label: detail.name, to: `/s/${detail.id}` }, { label: "Library" }]}
      />
      <LibraryGrid
        spaceId={detail.id}
        items={data.items}
        totalBytes={data.total_bytes}
        types={typeList}
      />
    </div>
  );
}

function LibraryGrid({
  spaceId,
  items,
  totalBytes,
  types,
}: {
  spaceId: string;
  items: LibraryItem[];
  totalBytes: number;
  types: TypeSummary[];
}) {
  const [kind, setKind] = useState<LibraryKind>("all");
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<LibrarySort>("recent");
  const [propertyKey, setPropertyKey] = useState("");
  const [propertyValue, setPropertyValue] = useState<unknown>(undefined);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  // A property lives on one type, so the property filter needs exactly one.
  const typeKey = selectedTypes.length === 1 ? selectedTypes[0] : undefined;
  const typeDef = useType(spaceId, typeKey);
  const propertyDefs = useProperties(spaceId);
  const propertyChoices = useMemo(() => {
    if (!typeDef.data || !propertyDefs.data) {
      return [];
    }
    return columnChoices(typeDef.data, propertyDefs.data).filter(
      (choice) => choice.key !== "title" && choice.key !== "updated_at" && isFilterableFormat(choice.format),
    );
  }, [typeDef.data, propertyDefs.data]);
  const choice = propertyChoices.find((entry) => entry.key === propertyKey);
  const property = propertyDefs.data?.find((entry) => entry.key === propertyKey);
  const condition = choice
    ? propertyCondition(choice.key, choice.format as FilterableFormat, propertyValue)
    : null;
  const matched = useMatchingRecordIds(
    spaceId,
    condition && typeKey
      ? { type: typeKey, filter: { op: "and", conditions: [condition] } }
      : undefined,
  );
  const matchedIds = matched.data ? new Set(matched.data) : null;

  const filter = { kind, types: selectedTypes, query };
  const visible = useMemo(() => {
    const narrowed =
      condition && typeKey && matchedIds
        ? filterByMatchedRecords(items, typeKey, matchedIds)
        : items;
    return sortLibrary(filterLibrary(narrowed, filter), sort);
    // The filter object is rebuilt each render; its fields are the real inputs.
  }, [items, kind, selectedTypes, query, sort, condition, typeKey, matchedIds]);
  const photos = visible.filter((item) => item.kind === "image");

  function chooseTypes(next: string[]) {
    setSelectedTypes(next);
    setPropertyKey("");
    setPropertyValue(undefined);
  }

  function clear() {
    setKind(EMPTY_LIBRARY_FILTER.kind);
    setSelectedTypes([...EMPTY_LIBRARY_FILTER.types]);
    setQuery(EMPTY_LIBRARY_FILTER.query);
    setPropertyKey("");
    setPropertyValue(undefined);
  }

  return (
    <>
      {/*
        The page's one glass card, like the Schedule's: the head-count and the
        bytes under the name, the kind switch on the full row a phone gives it,
        then the filters the list obeys.
      */}
      <PageHeader
        title="Library"
        line={`${items.length} ${items.length === 1 ? "file" : "files"} · ${formatBytes(totalBytes)}`}
        controls={
          <>
            <AgendaSwitch
              label="Kind"
              value={kind}
              options={KINDS.map((entry) => ({ value: entry.value, label: entry.label }))}
              onChange={setKind}
              stretch
            />
            <div
              role="group"
              aria-label="Library filters"
              className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center"
            >
              <TypeFilter
                types={types}
                selected={selectedTypes}
                onChange={chooseTypes}
                stretch
              />
              {typeKey ? (
                <>
                  <FramedSelect
                    label="Filter by property"
                    value={propertyKey}
                    onChange={(value) => {
                      setPropertyKey(value);
                      setPropertyValue(undefined);
                    }}
                  >
                    <option value="">Any property</option>
                    {propertyChoices.map((entry) => (
                      <option key={entry.key} value={entry.key}>
                        {entry.label}
                      </option>
                    ))}
                  </FramedSelect>
                  {choice ? (
                    <PropertyValueControl
                      spaceId={spaceId}
                      format={choice.format as FilterableFormat}
                      property={property}
                      value={propertyValue}
                      onChange={setPropertyValue}
                    />
                  ) : null}
                </>
              ) : null}
              <FramedSelect
                label="Sort files"
                value={sort}
                onChange={(value) => setSort(value as LibrarySort)}
              >
                {SORTS.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </FramedSelect>
            </div>
            <span
              className={cn(
                AGENDA_TOOLBAR_GLASS,
                "w-full focus-within:border-accent sm:w-[13rem]",
              )}
            >
              <input
                type="search"
                aria-label="Search files by name"
                className="h-9 min-h-9 w-full min-w-0 bg-transparent px-2 text-[13px] text-ink outline-none placeholder:text-faint pointer-coarse:h-11 pointer-coarse:text-[16px]"
                placeholder="Search names"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </span>
          </>
        }
        controlsClassName="max-sm:gap-2"
      />

      {items.length === 0 ? (
        <EmptyState className="mt-4" sentence="No files yet. Add one from a record." />
      ) : visible.length === 0 ? (
        <EmptyState
          className="mt-4"
          sentence="No files match these filters."
          action={
            <button
              type="button"
              className="inline-flex min-h-10 w-fit items-center rounded-full border border-line-interactive/70 bg-raised/40 px-4 text-sm text-ink transition-colors hover:border-line-strong pointer-coarse:min-h-11"
              onClick={clear}
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <ul
          aria-label="Library files"
          className="mt-6 columns-2 gap-3 sm:columns-3 xl:columns-4"
        >
          {visible.map((item) => (
            <li key={item.path} className="mb-3 break-inside-avoid">
              <LibraryCard
                spaceId={spaceId}
                item={item}
                onOpen={(event) => {
                  const index = photos.findIndex((photo) => photo.path === item.path);
                  if (index === -1) {
                    return;
                  }
                  opener.current = event.currentTarget;
                  setOpenIndex(index);
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {openIndex !== null && photos[openIndex] ? (
        <ImageLightbox
          spaceId={spaceId}
          images={photos.map((photo) => ({ path: photo.path, title: photo.name }))}
          index={openIndex}
          onIndexChange={setOpenIndex}
          returnFocus={opener}
          onClose={() => setOpenIndex(null)}
        />
      ) : null}
    </>
  );
}

/**
 * A select in the shared pill frame: the frame supplies the height and the
 * border, so a sort or a property filter stands exactly as tall as the chip
 * beside it instead of sitting a step short.
 */
function FramedSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <span className={cn(AGENDA_TOOLBAR_GLASS, "max-sm:w-full")}>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(AGENDA_SEGMENT, "max-sm:flex-1 bg-transparent pr-1 text-ink")}
      >
        {children}
      </select>
    </span>
  );
}

function LibraryCard({
  spaceId,
  item,
  onOpen,
}: {
  spaceId: string;
  item: LibraryItem;
  onOpen: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const image = item.kind === "image";
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface transition-colors hover:border-line-strong">
      {image ? (
        <button
          type="button"
          aria-label={`Open image ${item.name}`}
          className="block w-full border-b rule bg-raised transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
          onClick={onOpen}
        >
          <img
            src={thumbnailUrl(spaceId, item.path, 512)}
            alt=""
            loading="lazy"
            className="block w-full"
          />
        </button>
      ) : null}
      <div className="grid gap-1.5 p-2.5">
        <div className="flex items-baseline gap-2">
          {image ? null : (
            <FileText aria-hidden size={13} className="shrink-0 text-faint" />
          )}
          <span className="min-w-0 flex-1 truncate text-[13px] text-ink" title={item.name}>
            {item.name}
          </span>
          {item.unused ? (
            <span className="label shrink-0 rounded-full border border-line px-1.5 py-0.5 text-[11px] text-muted">
              Unused
            </span>
          ) : null}
        </div>
        <ThumbRow className="items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-faint">{formatBytes(item.size)}</span>
          {image ? null : (
            <a
              href={fileUrl(spaceId, item.path)}
              download={item.name}
              aria-label={`Download ${item.name}`}
              className="inline-flex min-h-6 items-center gap-1 rounded-full border border-line px-2 text-[11px] text-muted transition-colors hover:border-line-strong hover:text-ink pointer-coarse:min-h-11"
            >
              <Images aria-hidden size={11} />
              Download
            </a>
          )}
        </ThumbRow>
        {item.records.length > 0 ? (
          <RecordChips spaceId={spaceId} records={item.records} />
        ) : null}
      </div>
    </div>
  );
}

/** One chip per record that names these bytes; a trashed use never navigates. */
function RecordChips({
  spaceId,
  records,
}: {
  spaceId: string;
  records: LibraryRecord[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {records.map((record) =>
        record.trashed ? (
          <span
            key={record.id}
            title={`${record.type_name} · ${record.field_name}`}
            className="inline-flex min-h-6 items-center gap-1 rounded-full border border-line px-2 text-[11px] text-faint pointer-coarse:min-h-11"
          >
            <span className="max-w-[9rem] truncate">{record.title}</span>
            <span className="label">In trash</span>
          </span>
        ) : (
          <Link
            key={record.id}
            to={`/s/${spaceId}/o/${record.id}`}
            title={`${record.type_name} · ${record.field_name}`}
            className="inline-flex min-h-6 items-center gap-1 rounded-full border border-line bg-raised/40 px-2 text-[11px] text-ink transition-colors hover:border-line-strong pointer-coarse:min-h-11"
          >
            {record.icon ? <span aria-hidden>{record.icon}</span> : null}
            <span className="max-w-[9rem] truncate">{record.title}</span>
          </Link>
        ),
      )}
    </div>
  );
}

/**
 * The value control one property format needs. An empty choice narrows
 * nothing, so "Any …" is a real option rather than a placeholder.
 */
function PropertyValueControl({
  spaceId,
  format,
  property,
  value,
  onChange,
}: {
  spaceId: string;
  format: FilterableFormat;
  property: PropertyDef | undefined;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const relation = useRelationChoices(spaceId, property, format === "relation");
  const frame = cn(SEARCH, "shrink-0 pr-2");

  if (format === "checkbox") {
    return (
      <select
        aria-label="Property value"
        className={frame}
        value={value === true ? "true" : value === false ? "false" : ""}
        onChange={(event) =>
          onChange(event.target.value === "" ? undefined : event.target.value === "true")
        }
      >
        <option value="">Any</option>
        <option value="true">Checked</option>
        <option value="false">Unchecked</option>
      </select>
    );
  }

  if (format === "relation") {
    return (
      <select
        aria-label="Property value"
        className={cn(frame, "max-w-[14rem]")}
        value={typeof value === "string" ? value : ""}
        disabled={relation.loading && relation.choices.length === 0}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Any record</option>
        {relation.choices.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.title}
          </option>
        ))}
      </select>
    );
  }

  if (format === "select" || format === "multi_select") {
    return (
      <select
        aria-label="Property value"
        className={cn(frame, "max-w-[14rem]")}
        value={typeof value === "string" ? value : ""}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Any option</option>
        {(property?.options ?? []).map((option) => (
          <option key={option.key} value={option.key}>
            {option.name}
          </option>
        ))}
      </select>
    );
  }

  if (format === "number") {
    return (
      <input
        type="number"
        aria-label="Property value"
        className={cn(SEARCH, "w-[8rem] shrink-0")}
        placeholder="Any number"
        value={typeof value === "number" || typeof value === "string" ? String(value) : ""}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  return (
    <input
      type="search"
      aria-label="Property value"
      className={cn(SEARCH, "w-full sm:w-[12rem]")}
      placeholder="Contains…"
      value={typeof value === "string" ? value : ""}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
