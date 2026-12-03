import { Sigma, SquareFunction } from "lucide-react";

import type { PropertyFormat } from "@/api/types";
import { FormatChip } from "@/components/ui/page";
import { formatLabel } from "@/lib/schema";

/**
 * A property's format marker. A narrow sheet keeps the calculated kind as its
 * glyph ahead of the format word, so a long name never has to shrink to an
 * ellipsis for the chip; a wide one spells the kind out.
 */
export function PropertyFormatChip({
  format,
  computed,
}: {
  format: PropertyFormat;
  computed?: string | null;
}) {
  const word = formatLabel(format);
  const ComputeGlyph = computed === "Summary" ? Sigma : SquareFunction;
  return (
    <FormatChip
      title={computed ? `${computed} · ${word}` : word}
      className="border-accent/40 bg-accent-wash text-accent-on-wash"
    >
      {computed ? (
        <>
          <span className="hidden sm:inline">{computed} · </span>
          <ComputeGlyph
            aria-hidden
            size={11}
            strokeWidth={1.75}
            className="mr-1 sm:hidden"
          />
        </>
      ) : null}
      {word}
    </FormatChip>
  );
}
