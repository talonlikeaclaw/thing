import { Search } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, Ref } from "react";

import { cn } from "@/lib/cn";

interface SearchRowProps {
  value: string;
  onChange: (value: string) => void;
  /** The input's accessible name. */
  label: string;
  placeholder: string;
  /** The match count, printed in mono at the trailing edge. */
  count?: ReactNode;
  /** `compact` keeps a popover's own density; the default matches a sheet list. */
  size?: "default" | "compact";
  className?: string;
  inputRef?: Ref<HTMLInputElement>;
  inputProps?: Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "onChange" | "aria-label" | "placeholder"
  >;
}

/**
 * The one filter row for a list surface: a quiet field on the list's own
 * ground, closed by a hairline. Toolbar searches keep their own frame.
 */
export function SearchRow({
  value,
  onChange,
  label,
  placeholder,
  count,
  size = "default",
  className,
  inputRef,
  inputProps,
}: SearchRowProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-[8px] border-b rule px-2.5 pb-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
        className,
      )}
    >
      <Search
        aria-hidden
        size={size === "compact" ? 12 : 13}
        className="shrink-0 text-faint"
      />
      <input
        {...inputProps}
        ref={inputRef}
        type="search"
        value={value}
        aria-label={label}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-faint",
          size === "compact"
            ? "h-8 text-[13px] pointer-coarse:h-11 pointer-coarse:text-[16px]"
            : "h-9 text-[13px] pointer-coarse:h-11 pointer-coarse:text-base max-sm:h-11 max-sm:text-base",
        )}
      />
      {count !== undefined ? (
        <span className="tnum shrink-0 font-mono text-[11px] text-faint">{count}</span>
      ) : null}
    </div>
  );
}
