import { Plus, X } from "lucide-react";

import type { PropertyDef, RuleDef, Tone, TypeDef } from "@/api/types";
import { FilterConditions } from "@/components/filter-conditions";
import { Button } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { MAX_RULES } from "@/lib/views";

const TONES: { value: Tone; label: string; className: string }[] = [
  {
    value: "accent",
    label: "Accent",
    className:
      "aria-pressed:border-accent aria-pressed:bg-accent-wash aria-pressed:text-accent-on-wash",
  },
  {
    value: "warning",
    label: "Warning",
    className:
      "aria-pressed:border-warning aria-pressed:bg-[color-mix(in_srgb,var(--color-warning)_14%,transparent)] aria-pressed:text-warning",
  },
  {
    value: "danger",
    label: "Danger",
    className:
      "aria-pressed:border-danger aria-pressed:bg-[color-mix(in_srgb,var(--color-danger)_14%,transparent)] aria-pressed:text-danger",
  },
];

interface RulesEditorProps {
  spaceId: string;
  type: TypeDef;
  properties: PropertyDef[];
  rules: RuleDef[];
  today: string;
  onChange: (rules: RuleDef[]) => void;
}

/**
 * A view's saved conditional formatting: a list of filters, each bound to one
 * of the theme's three row tones. The first matching rule wins.
 */
export function RulesEditor({
  spaceId,
  type,
  properties,
  rules,
  today,
  onChange,
}: RulesEditorProps) {
  function replace(index: number, next: RuleDef) {
    onChange(rules.map((rule, at) => (at === index ? next : rule)));
  }

  return (
    <div className="grid gap-2">
      {rules.length === 0 ? (
        <p className="text-data leading-[1.5] text-muted">
          No rules. A rule tints every record that matches its conditions.
        </p>
      ) : null}

      {rules.length > 0 ? (
        <div className="grid gap-1.5 rounded-[16px] bg-inset p-2">
          {rules.map((rule, index) => (
            <section
              key={index}
              aria-label={`Rule ${index + 1}`}
              className="rounded-[12px] bg-surface p-2.5"
            >
          <div className="flex items-start justify-between gap-2">
            <span className="label pt-1">Rule {index + 1}</span>
            <button
              type="button"
              aria-label={`Remove rule ${index + 1}`}
              className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-faint transition-colors hover:bg-raised hover:text-ink pointer-coarse:size-11"
              onClick={() => onChange(rules.filter((_, at) => at !== index))}
            >
              <X aria-hidden size={13} />
            </button>
          </div>

          <div
            role="group"
            aria-label={`Tone for rule ${index + 1}`}
            className="mt-1.5 flex flex-wrap gap-1"
          >
            {TONES.map((tone) => (
              <button
                key={tone.value}
                type="button"
                aria-pressed={rule.tone === tone.value}
                className={cn(
                  "min-h-8 rounded-full border border-line px-2.5 text-data text-muted transition-colors hover:border-line-strong hover:text-ink pointer-coarse:min-h-11",
                  tone.className,
                )}
                onClick={() => replace(index, { ...rule, tone: tone.value })}
              >
                {tone.label}
              </button>
            ))}
          </div>

          <div className="mt-2 border-t rule pt-2">
            <FilterConditions
              spaceId={spaceId}
              type={type}
              properties={properties}
              filter={rule.when}
              today={today}
              empty="No conditions: this rule tints every row."
              onChange={(when) => replace(index, { ...rule, when })}
            />
            </div>
          </section>
        ))}
        </div>
      ) : null}

      <Button
        type="button"
        variant="ghost"
        className="w-fit min-h-8 px-2 text-data pointer-coarse:min-h-11"
        disabled={rules.length >= MAX_RULES}
        onClick={() => onChange([...rules, { when: { op: "and", conditions: [] }, tone: "accent" }])}
      >
        <Plus aria-hidden size={13} />
        Add rule
      </Button>
      {rules.length >= MAX_RULES ? (
        <p className="text-data text-faint">A view holds at most {MAX_RULES} rules.</p>
      ) : null}
    </div>
  );
}
