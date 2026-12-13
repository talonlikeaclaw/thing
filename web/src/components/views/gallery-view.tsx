import { useRef, useState } from "react";
import { Link } from "react-router";

import type { ObjectSummary, PropertyDef, TypeDef, ViewDef } from "@/api/types";
import { useThumbHandedness } from "@/components/handedness";
import { ImageLightbox } from "@/components/image-lightbox";
import { PropertyValue } from "@/components/property-cell";
import { ThingIcon } from "@/components/thing-icon";
import { CardActions } from "@/components/views/card-actions";
import { TONE_SURFACE } from "@/components/views/tone";
import { cn } from "@/lib/cn";
import { coverPoint, imagePaths, thumbnailUrl } from "@/lib/files";
import { rowTone } from "@/lib/views";

interface GalleryViewProps {
  spaceId: string;
  /** The space's calendar zone for timestamp values. */
  timeZone?: string;
  type: TypeDef;
  view: ViewDef;
  rows: ObjectSummary[];
  properties: PropertyDef[];
  canEdit: boolean;
  completing: boolean;
  pendingRows: ReadonlySet<string>;
  verb: string;
  onComplete: (row: ObjectSummary) => void;
  onDuplicate: (row: ObjectSummary) => void;
  onTrash: (row: ObjectSummary) => void;
}

/**
 * A gallery of tiles: an image cover when the view names one (or the record
 * has one), otherwise the typographic cover label.
 */
export function GalleryView({
  spaceId,
  timeZone,
  type,
  view,
  rows,
  properties,
  canEdit,
  completing,
  pendingRows,
  verb,
  onComplete,
  onDuplicate,
  onTrash,
}: GalleryViewProps) {
  const handedness = useThumbHandedness();
  const propertyByKey = new Map(properties.map((property) => [property.key, property]));
  const cover = view.cover ? propertyByKey.get(view.cover) : undefined;
  const cards = view.columns.filter((key) => key !== "title");
  const [preview, setPreview] = useState<{ path: string; title: string } | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  return (
    <>
      <ul className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {rows.map((row) => {
          const tone = rowTone(view, row, properties);
          const coverLabel = cover ? row.values[cover.key]?.label.trim() : "";
          const coverValue = cover ? row.values[cover.key]?.value : undefined;
          const coverOption =
            cover?.format === "select" && typeof coverValue === "string"
              ? cover.options?.find((option) => option.key === coverValue)
              : undefined;
          const propertyImage =
            cover?.format === "image" &&
            typeof coverValue === "string" &&
            coverValue !== ""
              ? coverValue
              : cover?.format === "attachments"
                ? imagePaths(coverValue)[0]
                : undefined;
          // A non-image cover property keeps the typographic tile; the record's
          // own cover is only the fallback when no such property was chosen.
          const imagePath =
            propertyImage ??
            (cover?.format === "image" ||
            cover?.format === "attachments" ||
            cover === undefined
              ? row.cover
              : undefined);
          const point = coverPoint(row.cover_position);
          const objectPosition = `${point.x}% ${point.y}%`;
          // Option colours are user data: the editor stores hex, an older space
          // may name a CSS colour. `color-mix` accepts both; an unreadable colour
          // drops the declaration and the band keeps its `bg-raised`.
          const tint = coverOption
            ? `color-mix(in srgb, ${coverOption.color} 18%, transparent)`
            : undefined;
          return (
            <li key={row.id} className="relative min-w-0">
              <div
                className={cn(
                  "absolute top-1 z-10",
                  handedness === "left" ? "left-1" : "right-1",
                )}
              >
                <CardActions
                  row={row}
                  canEdit={canEdit}
                  completing={completing}
                  pending={pendingRows.has(row.id)}
                  showComplete={row.schedule !== undefined && row.schedule.status !== "done"}
                  verb={verb}
                  onImage={imagePath !== undefined}
                  onComplete={() => onComplete(row)}
                  onDuplicate={() => onDuplicate(row)}
                  onTrash={() => onTrash(row)}
                />
              </div>
              <div
                data-tone={tone ?? undefined}
                className={cn(
                  "flex h-full flex-col overflow-hidden rounded-card border border-line transition-colors hover:border-line-strong",
                  tone ? TONE_SURFACE[tone] : "bg-surface",
                )}
              >
                {imagePath ? (
                  <button
                    type="button"
                    aria-label={`Open image for “${row.title}”`}
                    className="block min-h-28 w-full border-b rule bg-raised transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      setPreview({ path: imagePath, title: row.title });
                    }}
                  >
                    <img
                      src={thumbnailUrl(spaceId, imagePath, 512)}
                      alt=""
                      loading="lazy"
                      className="aspect-video w-full object-cover"
                      style={
                        propertyImage === undefined ? { objectPosition } : undefined
                      }
                    />
                  </button>
                ) : (
                  <Link
                    to={`/s/${spaceId}/o/${row.id}`}
                    className="flex min-h-28 items-end justify-between gap-2 border-b rule bg-raised px-3 py-2.5"
                    style={tint ? { backgroundColor: tint } : undefined}
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex min-w-0 items-start gap-1.5">
                        {row.icon ? (
                          <ThingIcon
                            icon={row.icon}
                            name={row.title}
                            size="sm"
                            className="mt-0.5"
                          />
                        ) : null}
                        <span
                          className="display line-clamp-2 min-w-0 text-[length:var(--text-heading)] leading-[1.2] text-ink"
                          title={row.title}
                        >
                          {row.title}
                        </span>
                      </span>
                      {coverLabel ? (
                        <span
                          className="label min-w-0 truncate text-faint"
                          title={coverLabel}
                        >
                          {coverLabel}
                        </span>
                      ) : null}
                    </span>
                    {tint ? null : <ThingIcon icon={type.icon} name={type.name} size="lg" />}
                  </Link>
                )}
                <Link
                  to={`/s/${spaceId}/o/${row.id}`}
                  className="grid gap-1.5 px-3 py-2.5 pointer-coarse:min-h-11"
                >
                  {imagePath ? (
                    <span className="flex items-start gap-1.5">
                      {row.icon ? (
                        <ThingIcon
                          icon={row.icon}
                          name={row.title}
                          size="sm"
                          className="mt-0.5"
                        />
                      ) : null}
                      <span
                        title={row.title}
                        className="line-clamp-2 min-w-0 text-[length:var(--text-small)] font-medium leading-snug text-ink"
                      >
                        {row.title}
                      </span>
                    </span>
                  ) : null}
                  {cards.length > 0 ? (
                    <dl className="grid gap-0.5">
                      {cards.map((key) => {
                        const property = propertyByKey.get(key);
                        if (!property) {
                          return (
                            <div key={key} className="font-mono text-[11px] text-faint">
                              {key}
                            </div>
                          );
                        }
                        return (
                          <div
                            key={key}
                            className="flex min-w-0 items-baseline gap-1.5 text-data"
                          >
                            <dt className="shrink-0 text-[11px] text-faint">{property.name}</dt>
                            <dd className="min-w-0 truncate text-muted">
                              <PropertyValue
                                property={property}
                                value={row.values[key]?.value}
                                label={row.values[key]?.label ?? ""}
                                targets={row.values[key]?.targets}
                                missing={row.values[key]?.missing}
                                schedule={row.schedule}
                                timeZone={timeZone}
                              />
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  ) : null}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      {preview ? (
        <ImageLightbox
          spaceId={spaceId}
          images={[{ path: preview.path, title: preview.title }]}
          index={0}
          onIndexChange={() => {}}
          returnFocus={opener}
          onClose={() => setPreview(null)}
        />
      ) : null}
    </>
  );
}
