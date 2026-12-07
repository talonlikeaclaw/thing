import { Dialog } from "@base-ui/react/dialog";
import { Check, X, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  useCreateProperty,
  useCreateType,
  useDeleteProperty,
  useTypes,
  useUpdateType,
  useUpdateView,
} from "@/api/queries";
import type {
  PropertyDef,
  PropertyFormat,
  RecordLayout,
  TypeDef,
  ViewDef,
} from "@/api/types";
import { ThumbRow, useThumbHandedness } from "@/components/handedness";
import { FORMAT_ICONS } from "@/components/format-icon";
import { IconPicker } from "@/components/icon-picker";
import {
  ComputedFields,
  computedDraftProblem,
  computedPayload,
  emptyComputedDraft,
  type ComputedDraft,
} from "@/components/schema/computed-fields";
import {
  DisplayFields,
  displayPayload,
  emptyDisplayDraft,
  type DisplayDraft,
} from "@/components/schema/display-fields";
import { MembershipDefault } from "@/components/schema/membership-default";
import { OptionEditor } from "@/components/schema/option-editor";
import {
  ValidationFields,
  emptyValidationDraft,
  validationPayload,
  type ValidationDraft,
} from "@/components/schema/validation-fields";
import { PropertyPicker } from "@/components/property-picker";
import { Button, FormError, SelectField, TextField } from "@/components/ui/controls";
import { FormatChip } from "@/components/ui/page";
import {
  SheetFooter,
  SheetPopup,
  SheetViewport,
} from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { readApiProblems, readError } from "@/lib/display";
import { radioTargetIndex } from "@/lib/radio-keys";
import {
  availableProperties,
  defaultPickable,
  formatLabel,
  formatMatrix,
  hasOptions,
  optionInputs,
  STORED_FORMATS,
  type OptionDraft,
} from "@/lib/schema";
import { withColumn } from "@/lib/views";

type Stage = "type" | "property" | "member" | "view";
type Mode = "existing" | "new";

/** The sentinel a target-type select uses for "create one in this flow". */
const NEW_TARGET = "__new_type";

const STAGE_STORY: Record<Stage, string> = {
  type: "Could not create the type.",
  property: "Could not create the property.",
  member: "Could not add the property to this type.",
  view: "Could not add the column to this view.",
};

interface FormatCard {
  format: PropertyFormat;
  description: string;
  Icon: LucideIcon;
}

/** One card per format: the glyph, the label and what the column is for. */
const FORMAT_CARDS: FormatCard[] = (
  [
    { format: "text", description: "Names, notes and short written values." },
    { format: "number", description: "Amounts and measurements, sorted as numbers." },
    { format: "checkbox", description: "A single yes or no." },
    { format: "date", description: "One calendar day." },
    { format: "datetime", description: "A day and a time." },
    { format: "select", description: "One option from a coloured list." },
    { format: "multi_select", description: "Several options from one list." },
    { format: "url", description: "A web address that opens." },
    { format: "email", description: "An address that opens mail." },
    { format: "relation", description: "Records of another type." },
    { format: "recurrence", description: "A repeat cadence." },
    { format: "file", description: "One attachment of any kind." },
    { format: "image", description: "One picture with a preview." },
    { format: "attachments", description: "An ordered set of files and pictures." },
    { format: "member", description: "A person in this space." },
  ] as const
).map((card) => ({ ...card, Icon: FORMAT_ICONS[card.format] }));

/** The cards a stored property may pick; `list` is a calculated result. */
const STORED_FORMAT_CARDS = FORMAT_CARDS.filter((card) =>
  STORED_FORMATS.some((entry) => entry.value === card.format),
);

interface AddPropertyProps {
  spaceId: string;
  type: TypeDef;
  /** The whole space library; the sheet offers what the type does not carry. */
  library: PropertyDef[];
  /** The table view a new column joins; a record page omits it. */
  view?: ViewDef;
  /**
   * The record page's saved layout; when present, the new field joins it so a
   * field added from a record never lands hidden.
   */
  layout?: RecordLayout | null;
  /** Called once every stage succeeded, so an inline editor can adopt the member. */
  onAdded?: (property: PropertyDef) => void;
  onClose: () => void;
}

/**
 * Adds one property to a type from the table or from a record: an existing
 * library property or a new one with a name and a format. A relation can point
 * at an existing type or create one inside this flow.
 *
 * The write is ordinary calls in order — the target type, the property, the
 * type member, the view column — resumed from wherever it stopped. A retry
 * reuses every stage that already succeeded, so it never mints a second type,
 * property or member.
 */
export function AddPropertyDialog({
  spaceId,
  type,
  library,
  view,
  layout,
  onAdded,
  onClose,
}: AddPropertyProps) {
  const [available] = useState(() => availableProperties(type, library));
  const [mode, setMode] = useState<Mode>(available.length > 0 ? "existing" : "new");
  const [existingKey, setExistingKey] = useState(available[0]?.key ?? "");
  const [name, setName] = useState("");
  const [draft, setDraft] = useState<ComputedDraft>(emptyComputedDraft);
  const [display, setDisplay] = useState<DisplayDraft>(emptyDisplayDraft);
  const [validation, setValidation] = useState<ValidationDraft>(emptyValidationDraft);
  const [targetType, setTargetType] = useState(NEW_TARGET);
  const [targetName, setTargetName] = useState("");
  const [targetPlural, setTargetPlural] = useState("");
  const [targetIcon, setTargetIcon] = useState("");
  const [multi, setMulti] = useState(true);
  const [options, setOptions] = useState<OptionDraft[]>([]);
  const [showInView, setShowInView] = useState(view?.kind === "table");
  const [required, setRequired] = useState(false);
  const [defaultValue, setDefaultValue] = useState<unknown>(null);
  const [defaultInvalid, setDefaultInvalid] = useState(false);
  /** The membership fields follow the property: a switch starts them over. */
  function resetMembership() {
    setRequired(false);
    setDefaultValue(null);
    setDefaultInvalid(false);
  }
  const [createdType, setCreatedType] = useState<TypeDef | null>(null);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [memberAdded, setMemberAdded] = useState(false);
  const [columnAdded, setColumnAdded] = useState(false);
  const [error, setError] = useState<{
    stage: Stage;
    message: string;
    problems: ReturnType<typeof readApiProblems>;
  } | null>(null);
  const [running, setRunning] = useState<Stage | null>(null);
  const [pending, setPending] = useState(false);
  const errorRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef<HTMLDivElement | null>(null);
  const previousFormat = useRef(draft.format);

  const types = useTypes(spaceId);
  const createType = useCreateType(spaceId);
  const createProperty = useCreateProperty(spaceId);
  const updateType = useUpdateType(spaceId, type.key);
  const updateView = useUpdateView(spaceId, type.key, view?.key ?? "");
  const removeCreated = useDeleteProperty(spaceId, createdKey ?? "");
  const toast = useToast();

  const existing = available.find((property) => property.key === existingKey);
  const label = mode === "existing" ? (existing?.name ?? "") : name.trim();
  const format = draft.format;
  const spec = formatMatrix(format);
  const validationValue =
    draft.kind === "stored"
      ? validationPayload(validation, format, format === "relation" ? multi : false)
      : null;
  const relation = mode === "new" && draft.kind === "stored" && spec.relation;
  /** Only table, list and tree carry columns; the others have nothing to join. */
  const columnView =
    view !== undefined &&
    (view.kind === "table" || view.kind === "list" || view.kind === "tree");
  const addsColumn = columnView && showInView;
  const optionProblem =
    hasOptions(format) && options.some((option) => option.name.trim() === "");
  const createsType = relation && targetType === NEW_TARGET;
  const targetTypes = useMemo(
    () => types.data ?? [],
    [types.data],
  );
  const chosenTarget = createsType
    ? (createdType?.key ?? null)
    : targetType === NEW_TARGET
      ? null
      : targetType;
  /**
   * The definition the membership group edits against: the library property, or
   * the one this form is about to create. A calculated property has none.
   */
  const membershipProperty: PropertyDef | undefined =
    mode === "existing"
      ? existing
      : draft.kind === "stored"
        ? {
            key: "add-property-default",
            name: label || "Default",
            format,
            ...(relation && chosenTarget !== null
              ? { target_type: chosenTarget, multi }
              : {}),
            ...(validationValue ? { validation: validationValue } : {}),
          }
        : undefined;
  // A default belongs to the format it was typed for: switching the format or
  // the value kind starts the membership over, so a text default can never be
  // sent for a number.
  useEffect(() => {
    setRequired(false);
    setDefaultValue(null);
    setDefaultInvalid(false);
  }, [format, draft.kind]);

  // Choosing a format is the gesture that asks the next question; bring the
  // configuration under the grid into view without moving the first render.
  useEffect(() => {
    if (previousFormat.current === format) {
      return;
    }
    previousFormat.current = format;
    configRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [format]);

  const ready =
    !defaultInvalid &&
    !optionProblem &&
    (mode === "existing"
      ? existing !== undefined
      : label !== "" &&
        computedDraftProblem(draft) === null &&
        (!relation || chosenTarget !== null || targetName.trim() !== ""));
  const frozen = pending;
  /** Any stage that already wrote makes the inputs it used settled. */
  const settled =
    createdType !== null || createdKey !== null || memberAdded || columnAdded;
  /** A created property cannot be edited from this dialog; Retry only resumes. */
  const propertyFrozen = frozen || createdKey !== null || memberAdded;

  // A failure at the bottom of a long sheet must not be invisible under the
  // footer: bring the story and the server's sentence into view.
  useEffect(() => {
    if (error) {
      errorRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [error]);
  const actionLabel = pending
    ? "Adding…"
    : error
      ? "Retry"
      : addsColumn
        ? view?.kind === "table"
          ? "Add to table"
          : "Add to view"
        : "Add property";

  const stages: Stage[] = [
    ...(createsType ? (["type"] as Stage[]) : []),
    ...(mode === "new" ? (["property"] as Stage[]) : []),
    "member",
    ...(addsColumn ? (["view"] as Stage[]) : []),
  ];

  function done(stage: Stage): boolean {
    if (stage === "type") {
      return createdType !== null;
    }
    if (stage === "property") {
      return createdKey !== null;
    }
    if (stage === "member") {
      return memberAdded;
    }
    return columnAdded;
  }

  function stageLabel(stage: Stage): string {
    if (stage === "type") {
      return `Create the ${targetName.trim() || "new"} type`;
    }
    if (stage === "property") {
      return `Create the ${label || "new"} property`;
    }
    if (stage === "member") {
      return `Add ${label || "it"} to ${type.name}`;
    }
    return "Add the column to this view";
  }

  function runningLabel(stage: Stage): string {
    return `${stageLabel(stage)}…`;
  }

  async function submit() {
    if (pending || !ready) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      let targetKey = chosenTarget;
      let added: PropertyDef | undefined = existing;
      if (createsType && createdType === null) {
        setRunning("type");
        try {
          const created = await createType.mutateAsync({
            name: targetName.trim(),
            ...(targetPlural.trim() === "" ? {} : { name_plural: targetPlural.trim() }),
            ...(targetIcon.trim() === "" ? {} : { icon: targetIcon.trim() }),
          });
          setCreatedType(created);
          targetKey = created.key;
        } catch (failure) {
          setError({
            stage: "type",
            message: readError(failure),
            problems: readApiProblems(failure),
          });
          return;
        }
      }

      let key = createdKey ?? (mode === "existing" ? existingKey : null);
      if (mode === "new" && key === null) {
        setRunning("property");
        try {
          const displayValue = displayPayload(display, format);
          const property = await createProperty.mutateAsync({
            name: label,
            ...computedPayload(draft),
            ...(hasOptions(format) ? { options: optionInputs(options) } : {}),
            ...(displayValue ? { display: displayValue } : {}),
            ...(validationValue ? { validation: validationValue } : {}),
            ...(relation && targetKey !== null
              ? { target_type: targetKey, multi }
              : {}),
          });
          key = property.key;
          added = property;
          setCreatedKey(key);
        } catch (failure) {
          setError({
            stage: "property",
            message: readError(failure),
            problems: readApiProblems(failure),
          });
          return;
        }
      }
      if (key === null) {
        return;
      }

      if (!memberAdded) {
        setRunning("member");
        const members = type.properties.some((member) => member.key === key)
          ? type.properties
          : [
              ...type.properties,
              {
                key,
                required,
                featured: true,
                ...(defaultValue === null || defaultValue === undefined
                  ? {}
                  : { default: defaultValue }),
              },
            ];
        const layoutFields =
          layout && !layout.fields.includes(key) ? [...layout.fields, key] : null;
        try {
          await updateType.mutateAsync({
            properties: members,
            ...(layoutFields ? { layout: { fields: layoutFields } } : {}),
          });
          setMemberAdded(true);
        } catch (failure) {
          setError({
            stage: "member",
            message: readError(failure),
            problems: readApiProblems(failure),
          });
          return;
        }
      }

      if (view && addsColumn && !columnAdded) {
        setRunning("view");
        const next = withColumn(view, key, true);
        try {
          await updateView.mutateAsync({
            columns: next.columns,
            widths: next.widths,
          });
          setColumnAdded(true);
        } catch (failure) {
          setError({
            stage: "view",
            message: readError(failure),
            problems: readApiProblems(failure),
          });
          return;
        }
      }

      toast.showToast(`Added “${label}”.`);
      if (added) {
        onAdded?.(added);
      }
      onClose();
    } finally {
      setPending(false);
      setRunning(null);
    }
  }

  const handedness = useThumbHandedness();
  const title = (
    <div>
      <Dialog.Title className="text-[17px] font-medium">Add property</Dialog.Title>
      <Dialog.Description className="mt-1 text-[13px] text-muted">
        {columnView
          ? "It joins this type and the record panel. Choose whether this view gains a column."
          : view
            ? "It joins this type and the record panel. This view has no columns to join."
            : "It joins this type and the record panel. Add it to a view's columns when you open one."}
      </Dialog.Description>
    </div>
  );
  const close = (
    <Dialog.Close
      key="close"
      aria-label="Close add property"
      className={cn(
        "inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-full text-faint transition-colors hover:bg-raised hover:text-ink pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        handedness === "left" ? "-ml-1" : "-mr-1",
      )}
    >
      <X aria-hidden size={15} />
    </Dialog.Close>
  );
  const leftover =
    error !== null && (createdType !== null || createdKey !== null || memberAdded);

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !pending) {
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 scrim" />
        <SheetViewport>
          <SheetPopup className="sm:w-[36rem]">
            <div
              className={cn(
                "flex items-baseline gap-4 border-b rule px-4 py-3",
                handedness === "left" ? "justify-start" : "justify-between",
              )}
            >
              {handedness === "left" ? (
                <>
                  {close}
                  {title}
                </>
              ) : (
                <>
                  {title}
                  {close}
                </>
              )}
            </div>

            <form
              aria-label="Add property"
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div role="tablist" aria-label="Property source" className="flex gap-1 border-b rule pb-2">
                <TabButton
                  selected={mode === "existing"}
                  disabled={frozen || settled || available.length === 0}
                  onClick={() => {
                    setMode("existing");
                    resetMembership();
                  }}
                >
                  Existing
                </TabButton>
                <TabButton
                  selected={mode === "new"}
                  disabled={frozen || settled}
                  onClick={() => {
                    setMode("new");
                    resetMembership();
                  }}
                >
                  New
                </TabButton>
              </div>

              <div className="mt-3 rounded-[20px] bg-inset p-2">
              {mode === "existing" ? (
                available.length > 0 ? (
                  <div>
                    <p className="px-1 pb-1 text-[13px] text-muted">
                      Only properties this type does not carry yet.
                    </p>
                    <PropertyPicker
                      variant="list"
                      autoFocus
                      title="Choose a library property"
                      properties={available}
                      value={existingKey === "" ? null : existingKey}
                      onChange={(key) => {
                        setExistingKey(key);
                        resetMembership();
                      }}
                      className={frozen || memberAdded || columnAdded ? "pointer-events-none opacity-60" : undefined}
                    />
                  </div>
                ) : (
                  <p className="px-1 py-1 text-[13px] text-muted">
                    Every library property is already on this type. Create one instead.
                  </p>
                )
              ) : (
                <div className="grid gap-4 px-1 py-1">
                  <TextField
                    label="Name"
                    name="add-property-name"
                    required
                    maxLength={80}
                    autoFocus
                    disabled={propertyFrozen}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Artist"
                  />

                  <ComputedFields
                    draft={draft}
                    onChange={setDraft}
                    library={library}
                    type={type}
                    spaceId={spaceId}
                    disabled={propertyFrozen}
                    idPrefix="add-property"
                    problem={
                      error?.stage === "property" ? (error.problems[0] ?? null) : null
                    }
                    renderStoredFormat={(disabled) => (
                      <fieldset>
                        <legend className="label mb-2">Format</legend>
                        <div
                          role="radiogroup"
                          aria-label="Format"
                          className="grid grid-cols-2 gap-1.5 sm:grid-cols-3"
                        >
                          {STORED_FORMAT_CARDS.map(({ format: value, description, Icon }, index) => {
                            const selected = format === value;
                            // Fifteen cards leave one orphan in a two-column
                            // grid; the last one takes the full phone row.
                            const lastOdd =
                              index === STORED_FORMAT_CARDS.length - 1 &&
                              STORED_FORMAT_CARDS.length % 2 === 1;
                            return (
                              <button
                                key={value}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                aria-label={formatLabel(value)}
                                tabIndex={selected ? 0 : -1}
                                disabled={disabled}
                                onClick={() => setDraft({ ...draft, format: value })}
                                onKeyDown={(event) => {
                                  const next = radioTargetIndex(
                                    event.key,
                                    index,
                                    STORED_FORMAT_CARDS.length,
                                  );
                                  if (next === null) {
                                    return;
                                  }
                                  event.preventDefault();
                                  const buttons = Array.from(
                                    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                                      '[role="radio"]',
                                    ) ?? [],
                                  );
                                  buttons[next]?.focus();
                                  const target = STORED_FORMAT_CARDS[next]!;
                                  setDraft({ ...draft, format: target.format });
                                }}
                                className={cn(
                                  "grid min-h-16 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 rounded-[12px] border px-2.5 py-2 text-left transition-colors pointer-coarse:min-h-20",
                                  selected
                                    ? "border-accent/60 bg-accent-wash text-accent-on-wash"
                                    : "border-line-interactive/70 bg-raised/30 text-ink hover:border-line-strong",
                                  lastOdd && "col-span-2 sm:col-span-1",
                                )}
                              >
                                <Icon aria-hidden size={15} className="mt-0.5 text-muted" />
                                <span className="min-w-0">
                                  <span className="block text-[13px] font-medium">
                                    {formatLabel(value)}
                                  </span>
                                  <span className="block text-[11px] leading-4 text-muted">
                                    {description}
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}
                  />

                  {hasOptions(format) ? (
                    <div>
                      <p className="label mb-2">Options</p>
                      <OptionEditor
                        drafts={options}
                        onChange={setOptions}
                        canEdit={!propertyFrozen}
                        idPrefix="add-property"
                      />
                    </div>
                  ) : null}

                  <div ref={configRef} className="grid gap-4">
                  {spec.display ? (
                    <DisplayFields
                      draft={display}
                      onChange={setDisplay}
                      format={format}
                      aggregate={draft.kind === "rollup" ? draft.aggregate : undefined}
                      disabled={propertyFrozen}
                      idPrefix="add-property"
                    />
                  ) : null}

                  {draft.kind === "stored" ? (
                    <ValidationFields
                      draft={validation}
                      onChange={setValidation}
                      format={format}
                      multi={format === "relation" ? multi : false}
                      disabled={propertyFrozen}
                      idPrefix="add-property"
                    />
                  ) : null}

                  {relation ? (
                    <div className="grid gap-3">
                      <SelectField
                        label="Links to"
                        id="add-property-target"
                        value={targetType}
                        disabled={frozen || createdType !== null}
                        options={[
                          ...targetTypes.map((target) => ({
                            value: target.key,
                            label: target.name,
                          })),
                          { value: NEW_TARGET, label: "New type…" },
                        ]}
                        onValueChange={setTargetType}
                        hint="The type whose records this column links to."
                      />

                      {createsType ? (
                        <div className="grid gap-3 border-l border-accent/40 pl-3">
                          <TextField
                            label="Type name"
                            name="add-property-target-name"
                            required
                            maxLength={200}
                            disabled={frozen || createdType !== null}
                            value={targetName}
                            onChange={(event) => setTargetName(event.target.value)}
                            placeholder="Artist"
                          />
                          <TextField
                            label="Plural"
                            name="add-property-target-plural"
                            maxLength={200}
                            disabled={frozen || createdType !== null}
                            value={targetPlural}
                            onChange={(event) => setTargetPlural(event.target.value)}
                            placeholder={
                              targetName.trim() === "" ? "Artists" : `${targetName.trim()}s`
                            }
                            hint="Left empty, the server appends s."
                          />
                          <div>
                            <span className="label mb-1.5 block">Icon</span>
                            <IconPicker
                              variant="glyph"
                              label="Type icon"
                              value={targetIcon}
                              onChange={setTargetIcon}
                              disabled={frozen || createdType !== null}
                            />
                          </div>
                        </div>
                      ) : null}

                      <label className="flex min-h-10 items-center gap-2 text-[13px] pointer-coarse:min-h-11">
                        <input
                          type="checkbox"
                          checked={multi}
                          disabled={propertyFrozen}
                          onChange={(event) => setMulti(event.target.checked)}
                        />
                        Links to several records
                      </label>
                    </div>
                  ) : null}
                  </div>
                </div>
              )}
              </div>

              {columnView && view ? (
                <section className="mt-4">
                  <h3 className="label">This view</h3>
                  <div className="mt-2 rounded-[20px] bg-inset p-2">
                    <div className="rounded-[12px] bg-surface px-3 py-3">
                      <label className="flex min-h-10 items-center gap-2 text-[13px] text-ink pointer-coarse:min-h-11">
                        <input
                          type="checkbox"
                          checked={showInView}
                          disabled={pending || columnAdded}
                          className="h-4 w-4 accent-[var(--color-accent)] pointer-coarse:h-5 pointer-coarse:w-5"
                          onChange={(event) => setShowInView(event.target.checked)}
                        />
                        Show in {view.name}
                      </label>
                      <p className="mt-1 text-data text-muted">
                        {showInView
                          ? `Adds a column to ${view.name}; other views keep their columns.`
                          : `Leaves ${view.name} as it is; the record panel still gets the field.`}
                      </p>
                    </div>
                  </div>
                </section>
              ) : null}

              {membershipProperty ? (
                <section className="mt-4">
                  <h3 className="label">On this type</h3>
                  <div className="mt-2 rounded-[20px] bg-inset p-2">
                    <div className="rounded-[12px] bg-surface px-3 py-3">
                      <MembershipDefault
                        key={`${mode}:${draft.kind}:${format}`}
                        spaceId={spaceId}
                        member={{
                          key: membershipProperty.key,
                          required,
                          featured: true,
                          ...(defaultValue === null || defaultValue === undefined
                            ? {}
                            : { default: defaultValue }),
                        }}
                        property={membershipProperty}
                        canEdit={!propertyFrozen}
                        pickable={mode === "existing" || defaultPickable(format)}
                        onChange={(next) => {
                          setRequired(next.required);
                          setDefaultValue(next.default ?? null);
                        }}
                        onInvalid={setDefaultInvalid}
                      />
                    </div>
                  </div>
                </section>
              ) : null}

              {stages.length > 1 || error ? (
                <ol aria-label="Progress" className="mt-4 grid gap-1 border-t rule pt-3 pb-3">
                  {stages.map((stage) => {
                    const failed = error?.stage === stage;
                    const complete = done(stage);
                    const active = pending && running === stage;
                    return (
                      <li
                        key={stage}
                        data-status={
                          failed ? "error" : complete ? "done" : active ? "running" : "pending"
                        }
                        className={cn(
                          "flex items-baseline gap-2 text-data",
                          failed
                            ? "text-danger"
                            : complete
                              ? "text-muted"
                              : "text-faint",
                        )}
                      >
                        <span aria-hidden className="flex h-4 w-4 shrink-0 justify-center">
                          {complete ? (
                            <Check size={13} className="text-accent" />
                          ) : (
                            <span
                              className={cn(
                                "mt-1 h-1.5 w-1.5 rounded-full",
                                failed ? "bg-danger" : active ? "bg-accent" : "bg-line-strong",
                              )}
                            />
                          )}
                        </span>
                        <span>
                          {active
                            ? runningLabel(stage)
                            : stageLabel(stage)}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              ) : null}

              {error ? (
                <div ref={errorRef} className="mt-4 grid gap-2">
                  <p className="label text-danger">{STAGE_STORY[error.stage]}</p>
                  <FormError message={error.message} />
                  {error.stage === "member" && createdKey !== null ? (
                    <div className="grid gap-1.5">
                      <p className="text-[13px] text-muted">
                        The property exists but is not on this type, so its result type is
                        fixed. Remove it, correct the definition, then add it again.
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        className="w-fit min-h-9 px-3 text-[13px]"
                        disabled={removeCreated.isPending}
                        onClick={async () => {
                          try {
                            await removeCreated.mutateAsync(false);
                            setCreatedKey(null);
                            setMemberAdded(false);
                            setError(null);
                          } catch {
                            // The refusal stays beside the button.
                          }
                        }}
                      >
                        {removeCreated.isPending
                          ? "Removing…"
                          : "Remove the unfinished property"}
                      </Button>
                      <FormError
                        message={removeCreated.error ? readError(removeCreated.error) : null}
                      />
                    </div>
                  ) : null}
                  {leftover && !(error.stage === "member" && createdKey !== null) ? (
                    <p className="text-[13px] text-muted">
                      What already succeeded is kept; Retry finishes without creating a second
                      type, property or member.
                    </p>
                  ) : null}
                </div>
              ) : null}

              </div>

              <SheetFooter>
                <ThumbRow className="flex-wrap items-center gap-2">
                  {mode === "existing" && existing ? (
                    <FormatChip>{formatLabel(existing.format)}</FormatChip>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={pending}
                    onClick={onClose}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={pending || !ready}>
                    {actionLabel}
                  </Button>
                </ThumbRow>
              </SheetFooter>
            </form>
          </SheetPopup>
        </SheetViewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function TabButton({
  selected,
  disabled,
  onClick,
  children,
}: {
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "min-h-8 rounded-full px-3 text-[13px] transition-colors pointer-coarse:min-h-11",
        selected
          ? "bg-accent-wash text-accent-on-wash"
          : "text-muted hover:bg-raised hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
