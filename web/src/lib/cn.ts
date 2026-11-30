import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/*
 * The theme's own steps are not in tailwind-merge's default tables, so it
 * files them under the nearest group it does know: `text-data` and `text-small`
 * look like text colours, and merging one beside `text-accent-ink` silently
 * dropped the colour — a primary button then painted ink on its accent fill.
 * Registering the size and radius tokens keeps every conflict resolved by the
 * group the class actually belongs to.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["data", "label", "small", "body", "heading", "title", "display"] },
      ],
      rounded: [{ rounded: ["field", "card", "card-lg", "sheet"] }],
    },
  },
});

export function cn(...values: ClassValue[]): string {
  return twMerge(clsx(values));
}
