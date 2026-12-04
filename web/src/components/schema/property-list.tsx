import { type FormEvent, useState } from "react";

import { useCreateProperty } from "@/api/queries";
import type { PropertyDef, TypeSummary } from "@/api/types";
import { ThumbRow } from "@/components/handedness";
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
import { OptionEditor } from "@/components/schema/option-editor";
import {
  ValidationFields,
  emptyValidationDraft,
  validationPayload,
  type ValidationDraft,
} from "@/components/schema/validation-fields";
import { Button, FormError, SelectField, TextField } from "@/components/ui/controls";
import { EmptyState, FormatChip, SectionRule } from "@/components/ui/page";
import { SearchRow } from "@/components/ui/search-row";
import { cn } from "@/lib/cn";
import { readApiProblems, readError } from "@/lib/display";
import { searchProperties } from "@/lib/property-search";
import {
  computeKindLabel,
  formatLabel,
  formatMatrix,
  hasOptions,
  optionInputs,
  type OptionDraft,
} from "@/lib/schema";

interface PropertyListProps {
  spaceId: string;
  properties: PropertyDef[];
  types: TypeSummary[];
  selectedKey: string | undefined;
  canEdit: boolean;
  onSelect: (key: string) => void;
  onCreated: (key: string) => void;
  /** Whether the create form is open. */
  creating: boolean;
  /** Opens or closes the create form. */
  onCreatingChange: (creating: boolean) => void;
  /** False on a wide screen, where the form takes the editor column. */
  inlineCreate?: boolean;
}

/**
 * The property library: search it, open one, or start a new definition. The
 * create form is inline on a phone and moves to the editor column on a wide
 * screen, so a formula never has to be written in a 240px strip.
 */
export function PropertyList({
  spaceId,
  properties,
  types,
  selectedKey,
  canEdit,
  onSelect,
  onCreated,
  creating,
  onCreatingChange,
  inlineCreate = true,
}: PropertyListProps) {
  const [query, setQuery] = useState("");
  const matches = searchProperties(properties, query);

  return (
    <section aria-labelledby="schema-properties">
      <SectionRule
        id="schema-properties"
        title="Properties"
        count={properties.length}
      />

      {canEdit && creating && inlineCreate ? (
        <PropertyCreateForm
          spaceId={spaceId}
          properties={properties}
          types={types}
          canEdit={canEdit}
          onCreated={(key) => {
            onCreatingChange(false);
            onCreated(key);
          }}
          onCancel={() => onCreatingChange(false)}
        />
      ) : null}

      {properties.length === 0 ? (
        <EmptyState inline sentence="No properties yet. A property is a column definition the whole space can use." />
      ) : (
        <div className="mt-2 rounded-[16px] bg-inset p-2">
          <SearchRow
            value={query}
            onChange={setQuery}
            label="Search properties"
            placeholder="Search names and keys."
            count={`${matches.length} of ${properties.length}`}
          />
          {matches.length === 0 ? (
            <p className="px-2.5 py-3 text-[13px] text-muted">
              No property matches “{query.trim()}”.
            </p>
          ) : (
            <ul className="mt-1 grid gap-1.5">
              {matches.map((property) => {
                const current = property.key === selectedKey;
                const kind = computeKindLabel(property);
                return (
                  <li key={property.key} className="rounded-[12px] bg-surface">
                    <button
                      type="button"
                      aria-current={current ? "true" : undefined}
                      className="flex w-full items-center justify-between gap-3 rounded-[12px] px-2.5 py-2.5 text-left transition-colors hover:bg-raised hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-[current=true]:bg-accent-wash aria-[current=true]:text-accent-on-wash pointer-coarse:min-h-11"
                      onClick={() => onSelect(property.key)}
                    >
                      <span className="min-w-0">
                        <span
                          className={cn(
                            "block truncate text-[15px]",
                            current ? "text-accent-on-wash" : "font-medium text-accent",
                          )}
                        >
                          {property.name}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <FormatChip
                          className={cn(
                            "border-accent/40 text-accent-on-wash",
                            current ? undefined : "bg-accent-wash",
                          )}
                        >
                          {kind
                            ? `${kind} · ${formatLabel(property.format)}`
                            : formatLabel(property.format)}
                        </FormatChip>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

interface PropertyCreateFormProps {
  spaceId: string;
  properties: PropertyDef[];
  types: TypeSummary[];
  canEdit: boolean;
  onCreated: (key: string) => void;
  onCancel: () => void;
}

/**
 * One new property definition: a stored value, a formula over the fields its
 * type carries, or a rollup over a relation. The server owns syntax, references
 * and result-type compatibility; this form checks only empty fields and length.
 */
export function PropertyCreateForm({
  spaceId,
  properties,
  types,
  canEdit,
  onCreated,
  onCancel,
}: PropertyCreateFormProps) {
  const create = useCreateProperty(spaceId);
  const [name, setName] = useState("");
  const [draft, setDraft] = useState<ComputedDraft>(emptyComputedDraft);
  const [targetType, setTargetType] = useState("");
  const [multi, setMulti] = useState(false);
  const [options, setOptions] = useState<OptionDraft[]>([]);
  const [display, setDisplay] = useState<DisplayDraft>(emptyDisplayDraft);
  const [validation, setValidation] = useState<ValidationDraft>(emptyValidationDraft);
  const matrix = formatMatrix(draft.format);

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const computed = computedPayload(draft);
    const validationValue =
      draft.kind === "stored"
        ? validationPayload(
            validation,
            draft.format,
            draft.format === "relation" ? multi : false,
          )
        : null;
    const displayValue = displayPayload(display, computed.format);
    create.mutate(
      {
        name: name.trim(),
        ...computed,
        ...(hasOptions(computed.format) ? { options: optionInputs(options) } : {}),
        ...(displayValue ? { display: displayValue } : {}),
        ...(computed.format === "relation" && draft.kind === "stored"
          ? { multi, ...(targetType ? { target_type: targetType } : {}) }
          : {}),
        ...(validationValue ? { validation: validationValue } : {}),
      },
      {
        onSuccess: (created) => onCreated(created.key),
      },
    );
  }

  return (
    <section aria-labelledby="property-create" className="mt-3">
      <SectionRule id="property-create" level={3} title="New property" />
      <form className="mt-3 grid gap-3" onSubmit={onCreate}>
        <p className="border-l border-line-interactive pl-3 text-data text-muted">
          The key is derived from the name, permanent, and used in file paths and CSV
          headers.
        </p>
        <TextField
          label="Name"
          id="property-name"
          name="property-name"
          required
          maxLength={200}
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <ComputedFields
          draft={draft}
          onChange={setDraft}
          library={properties}
          spaceId={spaceId}
          idPrefix="new-property"
          problem={readApiProblems(create.error)[0] ?? null}
        />
        {draft.kind === "stored" && matrix.options ? (
          <div>
            <p className="label mb-1">Options</p>
            <OptionEditor
              drafts={options}
              onChange={setOptions}
              canEdit={canEdit}
              idPrefix="new-property"
            />
          </div>
        ) : null}
        {matrix.display ? (
          <DisplayFields
            draft={display}
            onChange={setDisplay}
            format={draft.format}
            aggregate={draft.kind === "rollup" ? draft.aggregate : undefined}
            disabled={!canEdit}
            idPrefix="new-property"
          />
        ) : null}
        {draft.kind === "stored" && matrix.validation ? (
          <ValidationFields
            draft={validation}
            onChange={setValidation}
            format={draft.format}
            multi={draft.format === "relation" ? multi : false}
            disabled={!canEdit}
            idPrefix="new-property"
          />
        ) : null}
        {draft.kind === "stored" && matrix.relation ? (
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <SelectField
              label="Links to"
              value={targetType}
              options={[
                { value: "", label: "Any type" },
                ...types.map((type) => ({ value: type.key, label: type.name })),
              ]}
              onValueChange={setTargetType}
            />
            <label className="label flex min-h-10 items-center gap-2">
              <input
                type="checkbox"
                checked={multi}
                onChange={(event) => setMulti(event.target.checked)}
              />
              Several targets
            </label>
          </div>
        ) : null}
        <FormError
          message={create.error ? readError(create.error) : computedDraftProblem(draft)}
        />
        <ThumbRow className="flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            className="min-h-9 px-3 text-[13px]"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            className="min-h-9 px-3 text-[13px]"
            disabled={
              create.isPending ||
              !name.trim() ||
              computedDraftProblem(draft) !== null
            }
          >
            {create.isPending ? "Creating…" : "Create property"}
          </Button>
        </ThumbRow>
      </form>
    </section>
  );
}
