import type { Metric, PropertyDef, SummaryKind } from "@/api/types";
import { SelectField } from "@/components/ui/controls";
import { summaryChoices, type SummaryChoice } from "@/lib/aggregate";

/**
 * The measures a pivot's cells can print for one property: the summary band's
 * list without its combined defaults, because a cell holds a single value.
 */
function pivotChoices(property: PropertyDef) {
  return summaryChoices(property.format).filter(
    (choice): choice is SummaryChoice & { value: SummaryKind } => choice.value !== "",
  );
}

/** The kind a measure starts at: the first its format offers, filled when none. */
function defaultKind(property: PropertyDef): SummaryKind {
  return pivotChoices(property)[0]?.value ?? "filled";
}

interface MeasureEditorProps {
  properties: PropertyDef[];
  value: Metric | null;
  onChange: (metric: Metric | null) => void;
  disabled?: boolean;
}

/**
 * One pivot's measure authoring: a record count or a stored property, then the
 * summary the property's format offers. The create form and the General panel
 * share it, so both write the same metric.
 */
export function MeasureEditor({
  properties,
  value,
  onChange,
  disabled,
}: MeasureEditorProps) {
  // A measure of `title` is the stored form of a record count; the editor
  // reads and writes the absent metric.
  const measureKey = value && value.property !== "title" ? value.property : "";
  const measure = measureKey
    ? properties.find((property) => property.key === measureKey)
    : undefined;
  // Stored properties only: a calculated one has no stored cells to bucket.
  const measures = properties.filter((property) => !property.compute);
  const choices = measure ? pivotChoices(measure) : [];

  return (
    <div className="grid gap-2">
      <SelectField
        label="Measure"
        value={measureKey}
        options={[
          { value: "", label: "Record count" },
          ...measures.map((property) => ({
            value: property.key,
            label: property.name,
          })),
        ]}
        onValueChange={(next) => {
          const property = measures.find((entry) => entry.key === next);
          onChange(
            property ? { kind: defaultKind(property), property: property.key } : null,
          );
        }}
        disabled={disabled}
      />
      {choices.length > 0 ? (
        <SelectField
          label="Summary"
          value={value?.kind ?? ""}
          options={choices}
          onValueChange={(next) => {
            if (measure) {
              onChange({ kind: next as SummaryKind, property: measure.key });
            }
          }}
          disabled={disabled}
        />
      ) : measure ? (
        <p className="pb-1 font-mono text-[11px] text-faint">Filled count</p>
      ) : null}
    </div>
  );
}
