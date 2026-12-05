import type { Tone } from "@/api/types";

/**
 * An opaque tonal ground for a pinned table cell. Mixed with the surface, so
 * columns sliding underneath can never show through the tint.
 */
export const TONE_GROUND: Record<Tone, string> = {
  accent: "bg-[color-mix(in_srgb,var(--color-accent)_9%,var(--color-surface))]",
  warning: "bg-[color-mix(in_srgb,var(--color-warning)_11%,var(--color-surface))]",
  danger: "bg-[color-mix(in_srgb,var(--color-danger)_10%,var(--color-surface))]",
};

/** The rail's 3 px seam, painted from a tinted row's opaque ground. */
export const TONE_SEAM: Record<Tone, string> = {
  accent:
    "after:bg-[color-mix(in_srgb,var(--color-accent)_9%,var(--color-surface))]",
  warning:
    "after:bg-[color-mix(in_srgb,var(--color-warning)_11%,var(--color-surface))]",
  danger:
    "after:bg-[color-mix(in_srgb,var(--color-danger)_10%,var(--color-surface))]",
};

/** The same ground a step brighter, for a tinted row under the pointer. */
export const TONE_GROUND_HOVER: Record<Tone, string> = {
  accent: "hover:bg-[color-mix(in_srgb,var(--color-accent)_13%,var(--color-surface))]!",
  warning: "hover:bg-[color-mix(in_srgb,var(--color-warning)_16%,var(--color-surface))]!",
  danger: "hover:bg-[color-mix(in_srgb,var(--color-danger)_15%,var(--color-surface))]!",
};

/** The row surface the first matching rule gives a record. */
export const TONE_SURFACE: Record<Tone, string> = {
  accent: `${TONE_GROUND.accent} ${TONE_GROUND_HOVER.accent}`,
  warning: `${TONE_GROUND.warning} ${TONE_GROUND_HOVER.warning}`,
  danger: `${TONE_GROUND.danger} ${TONE_GROUND_HOVER.danger}`,
};

/** The padding steps a table or list saves as its row height. */
export const ROW_HEIGHT: Record<string, string> = {
  compact: "py-0.5",
  regular: "py-1.5",
  relaxed: "py-2.5",
};
