import type { ReactNode } from "react";

import { ThumbRow } from "@/components/handedness";
import { cn } from "@/lib/cn";

interface PageHeaderProps {
  title: string;
  /** The title's mark, when the page has one. */
  icon?: ReactNode;
  /** One factual sentence; not a description of the page's own layout. */
  sentence?: ReactNode;
  /** A mono annotation at the title's trailing edge: a role, a count, a key. */
  meta?: ReactNode;
  /** The page's chips: a filter or the door. They read after the switch or tabs and before the main button. */
  titleActions?: ReactNode | ReactNode[];
  /** The exclusive switch or the tabs; it reads before the chips and the action. */
  controls?: ReactNode;
  /** The page's main button: the cluster's trailing edge from `sm`, the last full-width row on a phone. */
  actions?: ReactNode | ReactNode[];
  /** A full-width band inside the card; on a phone it sits above the action row. */
  panel?: ReactNode;
  /** The header's closing mono line: a count, a zone, a date. */
  line?: ReactNode;
  /** The line is a read in progress rather than the page's own fact. */
  settling?: boolean;
  /** Float under the shell while the page scrolls. Dates use it; forms and hashes do not. */
  sticky?: boolean;
  className?: string;
  controlsClassName?: string;
  actionsClassName?: string;
}

/**
 * The one page header, built like the type page's identity card: the page's
 * name with its mark, one mono fact line directly under it (the role, the
 * count, the zone and today), the page's sentence, then its controls. From
 * `sm` the chips and the action share one cluster at the title row's trailing
 * edge, the chips immediately left of the action; on a phone the action comes
 * first and the chips follow beneath it, so a filter never pushes the page's
 * own button down the card.
 */
export function PageHeader({
  title,
  icon,
  sentence,
  meta,
  titleActions,
  controls,
  actions,
  panel,
  line,
  settling = false,
  sticky = false,
  className,
  controlsClassName,
  actionsClassName,
}: PageHeaderProps) {
  const titleActionItems = Array.isArray(titleActions)
    ? titleActions
    : titleActions
      ? [titleActions]
      : [];
  const actionItems = Array.isArray(actions) ? actions : actions ? [actions] : [];
  const actionRow =
    actionItems.length > 0 ? (
      <ThumbRow
        className={cn(
          "gap-[var(--space-2)] max-sm:flex-col max-sm:items-stretch max-sm:[&>*]:w-full",
          "sm:shrink-0 sm:items-center",
          actionsClassName,
        )}
      >
        {actionItems}
      </ThumbRow>
    ) : null;
  const hasChips = titleActionItems.length > 0 || Boolean(controls);
  const hasCluster = hasChips || actionRow !== null;

  return (
    <header
      className={cn(
        "glass rounded-card-lg px-4 py-3 sm:px-5 sm:py-4",
        sticky && "lg:sticky lg:top-[calc(var(--shell-header-h)+0.5rem)] lg:z-20",
        className,
      )}
    >
      <div className="flex flex-col gap-[var(--space-2)] sm:flex-row sm:flex-wrap sm:items-start sm:gap-x-[var(--space-3)] sm:gap-y-[var(--space-2)]">
        <div className="flex min-w-0 items-center gap-[var(--space-3)] sm:mr-auto sm:min-w-[16rem] sm:max-w-[42rem] sm:flex-1">
          {icon}
          <div className="min-w-0 flex-1">
            <h1 className="display text-title text-balance break-words">{title}</h1>
            {meta || line ? (
              <p
                className="tnum mt-[var(--space-1)] flex flex-wrap items-baseline gap-x-[var(--space-2)] gap-y-[var(--space-1)] font-mono text-[length:var(--text-small)] text-muted"
                aria-live={settling ? undefined : "polite"}
              >
                {meta ? <span className="label shrink-0 text-muted">{meta}</span> : null}
                {meta && line ? (
                  <span aria-hidden className="text-faint">
                    ·
                  </span>
                ) : null}
                {line}
              </p>
            ) : null}
            {sentence ? (
              <p className="mt-[var(--space-1)] max-w-[62ch] text-[length:var(--text-small)] leading-[var(--text-small--line-height)] text-muted">
                {sentence}
              </p>
            ) : null}
          </div>
        </div>
        {hasCluster ? (
          <div className="flex min-w-0 flex-col gap-[var(--space-2)] max-sm:order-3 max-sm:w-full sm:shrink-0 sm:flex-row sm:flex-wrap sm:items-center sm:gap-[var(--space-2)] sm:order-2">
            {/* The action leads on a phone and closes the cluster from `sm`.
                The switch or tabs read first, then a filter or a door, so the
                door always occupies the header's right edge and a reader can
                toggle between two pages without moving the pointer. */}
            {actionRow ? (
              <div className="max-sm:order-1 sm:order-3 sm:shrink-0">{actionRow}</div>
            ) : null}
            {hasChips ? (
              <div
                className={cn(
                  // A pill child's radius is half its height; adding the p-2
                  // gutter keeps the inset band the same width at the corners
                  // as along the edges.
                  "flex min-w-0 flex-wrap items-center gap-[var(--space-2)] rounded-[calc(var(--control-standard)/2+var(--space-2))] pointer-coarse:rounded-[30px] max-sm:rounded-[30px] bg-inset p-2 max-sm:order-2 max-sm:w-full sm:order-1",
                  controlsClassName,
                )}
              >
                {controls ? (
                  <div className="flex min-w-0 flex-wrap items-center gap-[var(--space-2)] max-sm:w-full">
                    {controls}
                  </div>
                ) : null}
                {titleActionItems.length > 0 ? (
                  <ThumbRow
                    className={cn(
                      "min-w-0 flex-wrap items-center gap-[var(--space-2)]",
                      "max-sm:w-full max-sm:[&>*]:min-w-0 max-sm:[&>*]:flex-1",
                    )}
                  >
                    {titleActionItems}
                  </ThumbRow>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
        {panel ? (
          <div className="min-w-0 w-full max-sm:order-2 sm:order-3">{panel}</div>
        ) : null}
      </div>
    </header>
  );
}

interface SectionRuleProps {
  id?: string;
  title: ReactNode;
  /** h2 for a page section, h3 for a group inside one. */
  level?: 2 | 3;
  /** A mono count or annotation at the trailing edge. */
  count?: ReactNode;
  action?: ReactNode;
  tone?: "default" | "danger";
  className?: string;
}

/** The one hairline section rule: heading, optional count, optional action. */
export function SectionRule({
  id,
  title,
  level = 2,
  count,
  action,
  tone = "default",
  className,
}: SectionRuleProps) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div
      className={cn(
        "flex flex-wrap items-baseline justify-between gap-x-[var(--space-3)] gap-y-[var(--space-1)] border-b pb-[var(--space-2)]",
        tone === "danger" ? "border-danger/60" : "rule",
        className,
      )}
    >
      <Heading
        id={id}
        className={cn(
          level === 2 ? "text-heading font-medium" : "text-[15px] font-medium",
          tone === "danger" && "text-danger",
        )}
      >
        {title}
      </Heading>
      {count !== undefined || action ? (
        <span className="flex items-baseline gap-[var(--space-3)]">
          {count !== undefined ? <span className="label tnum">{count}</span> : null}
          {action}
        </span>
      ) : null}
    </div>
  );
}

interface EmptyStateProps {
  /** Names what is missing and the next action. */
  sentence: ReactNode;
  action?: ReactNode;
  /** Set when the empty state already sits inside a card; it draws no wrapper then. */
  inline?: boolean;
  className?: string;
}

/**
 * The one empty state: a sentence and, when there is one, the way forward.
 * It draws its own matte card, because an empty page is still a page; a caller
 * inside an existing card passes `inline` rather than nesting a second frame.
 */
export function EmptyState({ sentence, action, inline = false, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        !inline &&
          "rounded-card-lg border border-line bg-surface px-4 py-4 sm:px-5 sm:py-5",
        inline && "py-[var(--space-4)]",
        className,
      )}
    >
      <p className="max-w-[52ch] text-[length:var(--text-small)] leading-[var(--text-small--line-height)] text-muted">
        {sentence}
      </p>
      {action ? <div className="mt-[var(--space-3)]">{action}</div> : null}
    </div>
  );
}

interface FieldRowProps {
  /** The value column's label; `htmlFor` ties it to the control's id. */
  label: ReactNode;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * One label/value card in a long editor: label in a fixed leading column, the
 * control beside it from `sm` up, stacked on a phone.
 */
export function FieldRow({ label, htmlFor, hint, children, className }: FieldRowProps) {
  const labelClass = "label sm:pt-[10px]";
  return (
    <div
      className={cn(
        "grid gap-[var(--space-1)] rounded-[12px] bg-surface px-3 py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-start sm:gap-[var(--space-6)]",
        className,
      )}
    >
      {htmlFor ? (
        <label className={labelClass} htmlFor={htmlFor}>
          {label}
        </label>
      ) : (
        <span className={labelClass}>{label}</span>
      )}
      <div className="grid min-w-0 gap-[var(--space-2)]">
        {children}
        {hint ? (
          <p className="text-[length:var(--text-small)] leading-[var(--text-small--line-height)] text-muted">
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

interface GroupProps {
  /** The chapter's eyebrow; the controls answer it. */
  title: string;
  hint?: ReactNode;
  /** An anchor a deep link can scroll to. */
  id?: string;
  children: ReactNode;
  className?: string;
}

/**
 * One named group of a long schema form: the reader's decision first, then the
 * controls that answer it in a recessed tray of cards, so the body reads as
 * chapters rather than one flat list.
 */
export function Group({ title, hint, id, children, className }: GroupProps) {
  return (
    <section id={id} className={cn(className)}>
      <h3 className="label">{title}</h3>
      {hint ? (
        <p className="mt-1 max-w-[52ch] text-data leading-[1.5] text-muted">{hint}</p>
      ) : null}
      <div className="mt-2 grid gap-1.5 rounded-[20px] bg-inset p-2">{children}</div>
    </section>
  );
}

/**
 * A group's controls that name themselves — a segment, a checkbox, a grid of
 * labelled fields. They sit flush with the section's eyebrow: a label gutter
 * with nothing in it reads as a hole, and these controls already carry their
 * own labels.
 */
export function GroupControl({ children }: { children: ReactNode }) {
  return <div className="rounded-[12px] bg-surface px-3 py-3">{children}</div>;
}

/**
 * A property format or role marker: mono and pill-shaped. Quiet by default;
 * a caller tints it with the accent wash when it sits beside an accent property
 * name in the property-identity motif.
 */
export function FormatChip({
  children,
  className,
  title,
}: {
  children: ReactNode;
  className?: string;
  /** The full spelling, when the chip itself had to shorten it. */
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border border-line px-[var(--space-2)] py-0.5 font-mono text-[length:var(--text-label)] leading-[var(--text-label--line-height)] tracking-[0.09em] text-muted uppercase",
        className,
      )}
    >
      {children}
    </span>
  );
}
