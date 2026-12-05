import { ChevronRight } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";

import {
  type UpdateSpace,
  useCollectGarbage,
  useDeleteSpace,
  useLibrary,
  useSpace,
  useTypes,
  useUpdateSpace,
} from "@/api/queries";
import { AccentPicker } from "@/components/accent-picker";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ThumbRow } from "@/components/handedness";
import { IconPicker } from "@/components/icon-picker";
import { ThingIcon } from "@/components/thing-icon";
import { TimezonePicker } from "@/components/timezone-picker";
import { Button, FormError, TextField } from "@/components/ui/controls";
import { FieldRow, PageHeader, SectionRule } from "@/components/ui/page";
import { useToast } from "@/components/ui/toast";
import {
  ACCENTS,
  DEFAULT_ACCENT,
  isAccentId,
  type AccentId,
} from "@/lib/accent";
import { readError } from "@/lib/display";
import { formatBytes } from "@/lib/format";
import { useRouteMeta } from "@/lib/route";
import { useDirtyGuard } from "@/lib/use-dirty-guard";
import { timezoneNames } from "@/lib/timezone";

/** `/s/:spaceId/settings` — a space's name, icon, zone and deletion. */
export function SettingsPage() {
  const { spaceId } = useParams();
  const space = useSpace(spaceId);
  const types = useTypes(spaceId);
  const update = useUpdateSpace(spaceId ?? "");
  const accentUpdate = useUpdateSpace(spaceId ?? "");
  const remove = useDeleteSpace(spaceId ?? "");
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [zone, setZone] = useState("UTC");
  const [daily, setDaily] = useState("");
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    if (!space.data) {
      return;
    }
    setName(space.data.name);
    setIcon(space.data.icon ?? "");
    setZone(space.data.timezone);
    setDaily(space.data.daily_type ?? "");
  }, [space.data]);

  useRouteMeta("Space settings");

  const detail = space.data;
  if (!detail) {
    return <p className="text-[13px] text-muted">Reading the space…</p>;
  }
  const owner = detail.role === "owner";
  const trimmedName = name.trim();
  const nextIcon = icon.trim() ? icon.trim() : null;
  const accent: AccentId = isAccentId(detail.accent) ? detail.accent : DEFAULT_ACCENT;
  const accentPending = accentUpdate.isPending;

  /** Owners write the shared preset; everyone else sees it read-only. */
  const chooseAccent = (next: AccentId) => {
    if (!owner || accentPending) {
      return;
    }
    accentUpdate.mutate({ accent: next });
  };
  const resetAccent = () => {
    if (!owner || accentPending) {
      return;
    }
    accentUpdate.mutate({ accent: null });
  };

  const defaultAccentLabel =
    ACCENTS.find((preset) => preset.id === DEFAULT_ACCENT)?.label ?? DEFAULT_ACCENT;
  const accentReset =
    owner && detail.accent ? (
      <Button
        key="reset"
        variant="ghost"
        className="min-h-8 px-2 py-0 text-data"
        disabled={accentPending}
        onClick={resetAccent}
      >
        Reset to {defaultAccentLabel}
      </Button>
    ) : null;

  // Only send what changed, so saving one field never rewrites another.
  const changes: UpdateSpace = {};
  if (trimmedName !== detail.name) {
    changes.name = trimmedName;
  }
  if (nextIcon !== detail.icon) {
    changes.icon = nextIcon;
  }
  if (zone !== detail.timezone) {
    changes.timezone = zone;
  }
  if ((detail.daily_type ?? "") !== daily) {
    changes.daily_type = daily || null;
  }
  const dirty = Object.keys(changes).length > 0;
  const invalid = trimmedName === "";

  function saveDraft(): Promise<boolean> {
    if (!owner || !dirty || invalid || update.isPending) {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      update.mutate(changes, {
        onSuccess: (saved) => {
          toast.showToast(`Saved “${saved.name}”.`);
          resolve(true);
        },
        onError: () => resolve(false),
      });
    });
  }

  const guard = useDirtyGuard(dirty, saveDraft);

  const onSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!dirty || invalid || update.isPending) {
      return;
    }
    void saveDraft();
  };

  const onDelete = () => {
    if (confirm.trim() !== detail.name || remove.isPending) {
      return;
    }
    remove.mutate(
      { confirm },
      {
        onSuccess: () => {
          toast.showToast(`Deleted “${detail.name}”.`);
          navigate("/");
        },
      },
    );
  };

  return (
    <div className="settle max-w-[76rem]">
      <Breadcrumbs
        items={[{ label: detail.name, to: `/s/${detail.id}` }, { label: "Space settings" }]}
      />

      <PageHeader
        title="Space settings"
        meta={detail.role === "viewer" ? "viewer" : undefined}
      />

      <div className="mt-8 grid gap-4 xl:grid-cols-2 xl:items-start">
      <section aria-labelledby="space-identity" className="rounded-card-lg border border-line bg-surface p-5 sm:p-6">
        <SectionRule
          id="space-identity"
          title="Identity"
          count={update.isPending ? "saving" : undefined}
        />
        {owner ? (
          <form className="mt-2 grid gap-1.5 rounded-[20px] bg-inset p-2" onSubmit={onSave}>
            <FieldRow label="Icon" htmlFor="space-icon">
              <div>
                <IconPicker
                  variant="glyph"
                  id="space-icon"
                  label="Icon"
                  value={icon}
                  onChange={setIcon}
                  disabled={update.isPending}
                />
              </div>
            </FieldRow>
            <FieldRow label="Name" htmlFor="space-name">
              <TextField
                id="space-name"
                name="space-name"
                required
                maxLength={200}
                value={name}
                disabled={update.isPending}
                onChange={(event) => setName(event.target.value)}
              />
            </FieldRow>
            <FieldRow
              label="Timezone"
              htmlFor="space-timezone"
              hint="Due and overdue are calendar days in this zone."
            >
              <TimezonePicker
                id="space-timezone"
                label="Timezone"
                hideLabel
                value={zone}
                zones={timezoneNames(zone)}
                onValueChange={setZone}
                disabled={update.isPending}
              />
            </FieldRow>
            <FieldRow
              label="Daily note"
              htmlFor="space-daily"
              hint="A day's note is this type's record titled with its day, YYYY-MM-DD. Today opens the current day."
            >
              <select
                id="space-daily"
                className="h-9 w-full rounded-[10px] border border-line-interactive/70 bg-raised/40 px-3 text-[14px] text-ink transition-colors hover:border-line-strong focus:border-accent pointer-coarse:h-11 pointer-coarse:text-[16px]"
                value={daily}
                disabled={update.isPending}
                onChange={(event) => setDaily(event.target.value)}
              >
                <option value="">None</option>
                {(types.data ?? []).map((type) => (
                  <option key={type.key} value={type.key}>
                    {type.name}
                  </option>
                ))}
                {daily && !(types.data ?? []).some((type) => type.key === daily) ? (
                  <option value={daily}>{daily} (missing)</option>
                ) : null}
              </select>
            </FieldRow>
            {update.error || dirty || update.isSuccess ? (
              <div className="rounded-[12px] bg-surface px-3 py-3">
                <FormError message={update.error ? readError(update.error) : null} />
                <ThumbRow className="mt-2 flex-wrap items-baseline gap-3">
                  {dirty ? (
                    <span key="status" className="label">
                      unsaved changes
                    </span>
                  ) : update.isSuccess ? (
                    <span key="status" className="label text-accent">
                      saved
                    </span>
                  ) : null}
                  {dirty ? (
                    <Button key="save" type="submit" disabled={invalid || update.isPending}>
                      {update.isPending ? "Saving…" : "Save changes"}
                    </Button>
                  ) : null}
                </ThumbRow>
              </div>
            ) : null}
          </form>
        ) : (
          <div className="mt-4 grid gap-2">
            <div className="flex items-baseline gap-3">
              <ThingIcon icon={detail.icon} name={detail.name} size="md" />
              <span className="text-[17px]">{detail.name}</span>
            </div>
            <p className="font-mono text-data text-muted">{detail.timezone}</p>
            <p className="text-[13px] text-muted">
              Only an owner can change the name, icon, timezone, daily note or delete this space.
            </p>
          </div>
        )}

        <div className="mt-2 rounded-[20px] bg-inset p-2">
          <FieldRow label="Types & properties">
            <Link
              to={`/s/${detail.id}/schema`}
              className="inline-flex min-h-9 w-fit items-center gap-1.5 rounded-field text-[14px] text-ink transition-colors hover:text-accent pointer-coarse:min-h-11"
            >
              Open the type and property library
              <ChevronRight aria-hidden size={15} className="text-faint" />
            </Link>
          </FieldRow>
        </div>
      </section>

      <section aria-labelledby="space-appearance" className="rounded-card-lg border border-line bg-surface p-5 sm:p-6">
        <SectionRule
          id="space-appearance"
          title="Appearance"
          action={accentReset}
        />
        <p className="mt-4 text-[13px] text-muted">
          Sets the space&apos;s accent and the tint of its Night Glass. It marks focus, selection
          and the primary action.{" "}
          {owner ? "Every open client follows." : "Only an owner can change it."}
        </p>
        <div className="mt-2 rounded-[16px] bg-raised p-3.5 sm:p-4">
          <AccentPicker
            value={accent}
            onChange={chooseAccent}
            labelledBy="space-appearance"
            disabled={!owner || accentPending}
          />
          <FormError message={accentUpdate.error ? readError(accentUpdate.error) : null} />
        </div>
      </section>

      <StorageSection spaceId={detail.id} owner={owner} />
      </div>

      {guard}

      {owner ? (
        <section aria-labelledby="space-danger" className="mt-8 rounded-card-lg border border-danger/30 bg-surface p-5 sm:p-6">
          <SectionRule id="space-danger" tone="danger" title="Delete space" />
          <p className="mt-4 text-[13px] text-muted">
            Deletes <span className="font-mono">{detail.id}</span> and every file inside it. This
            cannot be undone; restore the data directory from a backup to get it back.
          </p>
          <div className="mt-4 grid gap-3 rounded-[16px] bg-raised p-3.5 sm:p-4">
            <TextField
              label={
                <>
                  Type <span className="normal-case">{detail.name}</span> to confirm
                </>
              }
              name="space-confirm"
              value={confirm}
              autoComplete="off"
              disabled={remove.isPending}
              onChange={(event) => setConfirm(event.target.value)}
            />
            <FormError message={remove.error ? readError(remove.error) : null} />
            <ThumbRow className="flex-wrap items-center gap-3">
              <Button
                variant="destructive"
                className="w-fit"
                disabled={confirm.trim() !== detail.name || remove.isPending}
                onClick={onDelete}
              >
                {remove.isPending ? "Deleting…" : "Delete this space"}
              </Button>
            </ThumbRow>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/**
 * The space's attachment storage: what the bytes weigh, what nothing names, and
 * the owner's one collection. A reader sees the totals but no action.
 */
export function StorageSection({ spaceId, owner }: { spaceId: string; owner: boolean }) {
  const library = useLibrary(spaceId);
  const collect = useCollectGarbage(spaceId);
  const toast = useToast();

  /** Owners reclaim the bytes nothing references; the toast reports the total. */
  const onCollect = () => {
    if (!owner || collect.isPending) {
      return;
    }
    collect.mutate(undefined, {
      onSuccess: (report) =>
        toast.showToast(
          `Removed ${report.removed} file${report.removed === 1 ? "" : "s"}, freed ${formatBytes(report.freed_bytes)}`,
        ),
    });
  };

  return (
    <section
      aria-labelledby="space-storage"
      className="rounded-card-lg border border-line bg-surface p-5 sm:p-6"
    >
      <SectionRule
        id="space-storage"
        title="Attachments"
        count={library.data ? formatBytes(library.data.total_bytes) : undefined}
      />
      {library.isPending ? (
        <p className="mt-4 text-[13px] text-muted">Measuring the storage…</p>
      ) : library.data ? (
        <div className="mt-2 grid gap-3 rounded-[16px] bg-raised p-3.5 sm:p-4">
          <p className="text-[13px] text-muted">
            {formatBytes(library.data.total_bytes)} used by this space's covers, attachments and
            bodies.
            {library.data.unused_bytes > 0
              ? ` ${formatBytes(library.data.unused_bytes)} belongs to files no record names.`
              : " Nothing is waiting to be collected."}
          </p>
          <FormError message={collect.error ? readError(collect.error) : null} />
          {owner ? (
            <ThumbRow className="flex-wrap items-center gap-3">
              <span className="text-data text-faint">
                Removes only the bytes no record, cover or body names.
              </span>
              <Button
                variant="ghost"
                className="min-h-9 px-3 text-data pointer-coarse:min-h-11"
                disabled={collect.isPending || library.data.unused_bytes === 0}
                onClick={onCollect}
              >
                {collect.isPending ? "Collecting…" : "Collect unused"}
              </Button>
            </ThumbRow>
          ) : (
            <p className="text-[13px] text-muted">
              Only an owner can collect unused files.
            </p>
          )}
        </div>
      ) : null}
    </section>
  );
}
