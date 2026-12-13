import { Dialog } from "@base-ui/react/dialog";
import { Eye, EyeOff, Lock, Pencil, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";

import { useUpdateType } from "@/api/queries";
import type { PropertyDef, TypeDef, TypeProperty, ViewDef } from "@/api/types";
import { AddPropertyDialog } from "@/components/add-property";
import { ThumbRow, useThumbHandedness } from "@/components/handedness";
import { PropertyFormatChip } from "@/components/schema/format-chip";
import { PropertyEditorSheet } from "@/components/schema/property-editor";
import { SmallButton } from "@/components/schema/small-button";
import { Button } from "@/components/ui/controls";
import { useToast } from "@/components/ui/toast";
import { PositionMenu } from "@/components/ui/position-menu";
import { SearchRow } from "@/components/ui/search-row";
import {
  SheetCloseButton,
  SheetHeader,
  SheetPopup,
  SheetTitle,
  SheetViewport,
} from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import { readError } from "@/lib/display";
import { foldProperty, scoreProperty } from "@/lib/property-search";
import {
  computeKindLabel,
  effectiveMembers,
  effectiveProperties,
  moveKeyTo,
  moveProperty,
  removeProperty,
} from "@/lib/schema";

interface ManagePropertiesProps {
  spaceId: string;
  type: TypeDef;
  /** The whole space library; the add sheet offers what the type does not carry. */
  library: PropertyDef[];
  canEdit: boolean;
  /** The table view an added column joins, when the opener has one. */
  view?: ViewDef;
  /**
   * Edit the record page's field layout instead of the type's member order:
   * reorder the shown fields, hide or show one, and reset to the type order.
   */
  layoutMode?: boolean;
  onClose: () => void;
}

interface MemberRow {
  member: TypeProperty;
  property: PropertyDef | undefined;
  generated: boolean;
  /** Whether the record page currently shows this field. */
  shown: boolean;
}

/**
 * The type's property list as a sheet: search it, reorder the writable members,
 * edit one in the shared property form, remove one from this type, or add one.
 * Removing writes the member list immediately; the server's refusal names any
 * view that still depends on the property.
 */
export function ManageProperties({
  spaceId,
  type,
  library,
  canEdit,
  view,
  layoutMode = false,
  onClose,
}: ManagePropertiesProps) {
  const update = useUpdateType(spaceId, type.key);
  const handedness = useThumbHandedness();
  const [query, setQuery] = useState("");
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const toast = useToast();

  const members = useMemo(() => effectiveMembers(type), [type]);
  const memberKeys = useMemo(() => members.map((member) => member.key), [members]);
  const layout = layoutMode ? (type.layout?.fields ?? null) : null;
  const shownKeys = useMemo(() => {
    if (!layoutMode || layout === null) {
      return memberKeys;
    }
    const available = new Set(memberKeys);
    const seen = new Set<string>();
    const ordered: string[] = [];
    for (const key of layout) {
      if (available.has(key) && !seen.has(key)) {
        seen.add(key);
        ordered.push(key);
      }
    }
    return ordered;
  }, [layoutMode, layout, memberKeys]);

  const definitions = useMemo(
    () => effectiveProperties(type, library),
    [type, library],
  );
  const rows = useMemo<MemberRow[]>(() => {
    const generated = new Set((type.implicit_properties ?? []).map((property) => property.key));
    const shown = new Set(shownKeys);
    const byKey = new Map(members.map((member) => [member.key, member]));
    const order =
      layoutMode && layout !== null
        ? [...shownKeys, ...memberKeys.filter((key) => !shown.has(key))]
        : memberKeys;
    return order.flatMap((key) => {
      const member = byKey.get(key);
      if (!member) {
        return [];
      }
      return [
        {
          member,
          property: definitions.find((property) => property.key === key),
          generated: generated.has(key),
          shown: !layoutMode || shown.has(key),
        },
      ];
    });
  }, [layout, layoutMode, members, memberKeys, shownKeys, definitions]);
  const needle = foldProperty(query);
  const matches =
    needle === ""
      ? rows
      : rows.filter(({ member, property }) =>
          property
            ? scoreProperty(property, needle) !== null
            : foldProperty(member.key).includes(needle),
        );
  const editingRow = rows.find((row) => row.member.key === editingKey);
  const editing = editingRow?.property;
  const writable = layoutMode ? shownKeys.length : type.properties.length;

  function write(next: TypeProperty[], key: string) {
    setPendingKey(key);
    update.mutate(
      { properties: next },
      {
        onError: (failure) => toast.showToast(readError(failure), "danger"),
        onSettled: () => setPendingKey(null),
      },
    );
  }

  function writeLayout(fields: string[], key: string) {
    setPendingKey(key);
    update.mutate(
      { layout: { fields } },
      {
        onError: (failure) => toast.showToast(readError(failure), "danger"),
        onSettled: () => setPendingKey(null),
      },
    );
  }

  function moveTo(key: string, position: number) {
    if (layoutMode) {
      const next = moveKeyTo(shownKeys, key, position);
      if (next !== shownKeys) {
        writeLayout(next, key);
      }
      return;
    }
    const from = type.properties.findIndex((member) => member.key === key);
    if (from === -1) {
      return;
    }
    const delta = position - 1 - from;
    if (delta === 0) {
      return;
    }
    write(moveProperty(type.properties, key, delta), key);
  }

  function hide(key: string) {
    writeLayout(
      shownKeys.filter((field) => field !== key),
      key,
    );
  }

  function show(key: string) {
    writeLayout([...shownKeys, key], key);
  }

  function resetLayout() {
    setPendingKey("__layout");
    update.mutate(
      { layout: null },
      {
        onError: (failure) => toast.showToast(readError(failure), "danger"),
        onSettled: () => setPendingKey(null),
      },
    );
  }

  function remove(key: string) {
    write(removeProperty(type.properties, key), key);
  }

  return (
    <>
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
            <SheetPopup className="sm:w-[38rem]">
              <SheetHeader
                className={cn(
                  "gap-[var(--space-3)]",
                  handedness === "left" ? "justify-start" : "justify-between",
                )}
              >
                {handedness === "left" ? (
                  <>
                    <SheetCloseButton label="Close properties" />
                    <SheetTitle className="min-w-0 flex-1 truncate">
                      Properties
                    </SheetTitle>
                  </>
                ) : (
                  <>
                    <SheetTitle className="min-w-0 flex-1 truncate">
                      Properties
                    </SheetTitle>
                    <SheetCloseButton label="Close properties" />
                  </>
                )}
              </SheetHeader>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--space-4)] py-[var(--space-3)] pb-[max(1rem,env(safe-area-inset-bottom))]">
                {layoutMode ? (
                  <p className="text-[13px] text-muted">
                    {type.name} shows {shownKeys.length} of {rows.length}{" "}
                    {rows.length === 1 ? "field" : "fields"} on a record. Reorder or
                    hide a field here; its pencil edits the definition. Views, search
                    and exports keep every property.
                  </p>
                ) : (
                  <p className="text-[13px] text-muted">
                    {type.name} carries {rows.length}{" "}
                    {rows.length === 1 ? "property" : "properties"}. Reorder or remove a member
                    here; the definition itself stays in the space library.
                  </p>
                )}
                {layoutMode && type.layout ? (
                  <Button
                    type="button"
                    variant="glass"
                    className="mt-3 min-h-9 border-line-strong/80 bg-ink/10 text-data pointer-coarse:min-h-11"
                    disabled={pendingKey !== null}
                    onClick={resetLayout}
                  >
                    Reset to type order
                  </Button>
                ) : null}

                <div className="mt-3 rounded-[20px] bg-inset p-2">
                  <SearchRow
                    value={query}
                    onChange={setQuery}
                    label="Search properties"
                    placeholder="Search properties."
                    count={`${matches.length} of ${rows.length}`}
                  />
                  {canEdit ? (
                    <Button
                      type="button"
                      variant="glass"
                      className="mt-2 mb-2 min-h-9 w-full justify-start text-data pointer-coarse:min-h-11"
                      disabled={pendingKey !== null}
                      onClick={() => setAdding(true)}
                    >
                      <Plus aria-hidden size={14} />
                      New property
                    </Button>
                  ) : null}

                  {matches.length === 0 ? (
                    <p className="px-2.5 py-3 text-[13px] text-muted">
                      {rows.length === 0
                        ? "This type has no properties yet. Add one to give its records a field."
                        : `No property matches “${query.trim()}”.`}
                    </p>
                  ) : (
                    <ul className="mt-1 grid grid-cols-1 gap-1.5">
                      {matches.map((row) => {
                        const { member, property, generated, shown } = row;
                        const name = property?.name ?? member.key;
                        const index = layoutMode
                          ? shownKeys.indexOf(member.key)
                          : type.properties.findIndex(
                              (candidate) => candidate.key === member.key,
                            );
                        return (
                          <li key={member.key} className="rounded-[12px] bg-surface px-2.5">
                            <ThumbRow className="items-center gap-2 py-1.5">
                              <span className="flex min-w-0 flex-1 flex-col">
                                <span className="truncate text-[14px] text-accent">{name}</span>
                                {generated ? (
                                  <span className="text-[11px] leading-4 text-muted">
                                    Set by the schedule.
                                  </span>
                                ) : null}
                                {layoutMode && !shown ? (
                                  <span className="text-[11px] leading-4 text-muted">
                                    Hidden on records.
                                  </span>
                                ) : null}
                              </span>
                              {property ? (
                                <PropertyFormatChip
                                  format={property.format}
                                  computed={computeKindLabel(property)}
                                />
                              ) : (
                                <span className="label shrink-0">unknown</span>
                              )}
                              {generated ? (
                                <span
                                  className="flex shrink-0 items-center gap-1 text-faint"
                                  title="Generated by the schedule"
                                >
                                  <Lock aria-hidden size={13} />
                                  <span className="sr-only">Locked</span>
                                </span>
                              ) : null}
                              {!canEdit ? null : layoutMode ? (
                                <>
                                  <SmallButton
                                    label={
                                      shown
                                        ? `Hide ${name} from records`
                                        : `Show ${name} on records`
                                    }
                                    disabled={pendingKey !== null}
                                    onClick={() =>
                                      shown ? hide(member.key) : show(member.key)
                                    }
                                  >
                                    {shown ? (
                                      <EyeOff aria-hidden size={14} />
                                    ) : (
                                      <Eye aria-hidden size={14} />
                                    )}
                                  </SmallButton>
                                  {generated ? null : (
                                    <SmallButton
                                      label={`Edit ${name}`}
                                      disabled={
                                        pendingKey !== null || property === undefined
                                      }
                                      onClick={() => setEditingKey(member.key)}
                                    >
                                      <Pencil aria-hidden size={14} />
                                    </SmallButton>
                                  )}
                                  {shown ? (
                                    <PositionMenu
                                      name={name}
                                      index={index + 1}
                                      count={writable}
                                      disabled={pendingKey !== null}
                                      onMove={(position) => moveTo(member.key, position)}
                                    />
                                  ) : null}
                                </>
                              ) : generated ? null : (
                                <>
                                  <SmallButton
                                    label={`Edit ${name}`}
                                    disabled={pendingKey !== null || property === undefined}
                                    onClick={() => setEditingKey(member.key)}
                                  >
                                    <Pencil aria-hidden size={14} />
                                  </SmallButton>
                                  <SmallButton
                                    label={`Remove ${name} from this type`}
                                    disabled={pendingKey !== null}
                                    onClick={() => remove(member.key)}
                                  >
                                    <X aria-hidden size={15} />
                                  </SmallButton>
                                  <PositionMenu
                                    name={name}
                                    index={index + 1}
                                    count={writable}
                                    disabled={pendingKey !== null}
                                    onMove={(position) => moveTo(member.key, position)}
                                  />
                                </>
                              )}
                            </ThumbRow>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </SheetPopup>
          </SheetViewport>
        </Dialog.Portal>
      </Dialog.Root>

      {adding ? (
        <AddPropertyDialog
          spaceId={spaceId}
          type={type}
          library={library}
          view={view}
          layout={layoutMode ? type.layout : undefined}
          onClose={() => setAdding(false)}
        />
      ) : null}

      {editingKey !== null && editing ? (
        <PropertyEditorSheet
          spaceId={spaceId}
          property={editing}
          canEdit={canEdit}
          type={type}
          member={editingRow?.member}
          onClose={() => setEditingKey(null)}
        />
      ) : null}
    </>
  );
}
