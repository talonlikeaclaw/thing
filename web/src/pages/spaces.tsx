import { Dialog } from "@base-ui/react/dialog";
import { Plus } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import { useCreateSpace, useMe, useSpaces } from "@/api/queries";
import type { SpaceSummary } from "@/api/types";
import { IconPicker } from "@/components/icon-picker";
import { ThingIcon } from "@/components/thing-icon";
import { ErrorState } from "@/components/error-state";
import { TimezonePicker } from "@/components/timezone-picker";
import { Button, FormError, TextField } from "@/components/ui/controls";
import {
  SheetCloseButton,
  SheetFooter,
  SheetHeader,
  SheetPopup,
  SheetTitle,
  SheetViewport,
} from "@/components/ui/sheet";
import { PageHeader } from "@/components/ui/page";
import { readError, shortId } from "@/lib/display";
import { defaultSpaceTimezone, timezoneNames } from "@/lib/timezone";
import { useRouteMeta } from "@/lib/route";
import { readVisits, sortByVisit, visitsKey, type Visits } from "@/lib/visits";

/** A keyed entry: the key opens the annotation, the name opens the space. */
function SpaceRow({ space }: { space: SpaceSummary }) {
  const [open, setOpen] = useState(false);
  const noteId = `entry-${space.id}`;

  return (
    <li className="settle rounded-[12px] bg-surface">
      <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-3 px-2.5 py-2.5 md:grid-cols-[5rem_minmax(0,1fr)]">
        <button
          type="button"
          className="label flex min-h-9 items-center text-left transition-colors hover:text-accent pointer-coarse:min-h-11"
          aria-expanded={open}
          aria-controls={noteId}
          title="Show this entry's annotation"
          onClick={() => setOpen((value) => !value)}
        >
          {shortId(space.id)}
        </button>
        <Link
          to={`/s/${space.id}`}
          className="group grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 self-stretch py-1.5 pointer-coarse:min-h-11 md:grid-cols-[minmax(0,1fr)_4rem_4rem_6rem]"
        >
          <span className="flex min-w-0 items-baseline gap-2">
            <ThingIcon icon={space.icon} name={space.name} size="md" />
            <span className="truncate text-[15px] font-medium group-hover:text-accent">
              {space.name}
            </span>
          </span>
          <span className="label tnum hidden text-right md:block">{space.member_count}</span>
          <span className="label tnum hidden text-right md:block">{space.type_count}</span>
          <span className="label justify-self-end text-right">{space.role}</span>
        </Link>
      </div>
      {open ? (
        <dl
          id={noteId}
          className="mb-3 grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-l border-line pl-3 font-mono text-data text-muted"
        >
          <dt className="text-faint">id</dt>
          <dd className="break-all">{space.id}</dd>
          <dt className="text-faint">members</dt>
          <dd className="tnum">{space.member_count}</dd>
          <dt className="text-faint">types</dt>
          <dd className="tnum">{space.type_count}</dd>
          <dt className="text-faint">settings</dt>
          <dd>
            <Link
              to={`/s/${space.id}/settings`}
              className="hover:text-accent"
            >
              edit or delete →
            </Link>
          </dd>
        </dl>
      ) : null}
    </li>
  );
}

export function SpaceListPage() {
  useRouteMeta("Spaces");
  const spaces = useSpaces();
  const me = useMe();
  const create = useCreateSpace();
  const navigate = useNavigate();
  const [timezone, setTimezone] = useState(defaultSpaceTimezone);
  const [icon, setIcon] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [visits, setVisits] = useState<Visits>({});
  const userId = me.data?.id;

  // Recency is browser-local; reading it here keeps the list honest across
  // reloads without a server field.
  useEffect(() => {
    if (!userId) {
      setVisits({});
      return;
    }
    setVisits(readVisits(window.localStorage, visitsKey(userId)));
  }, [userId]);

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    create.mutate(
      { name, timezone, ...(icon.trim() ? { icon: icon.trim() } : {}) },
      {
        onSuccess: (space) => {
          form.reset();
          setIcon("");
          setCreateOpen(false);
          navigate(`/s/${space.id}`);
        },
      },
    );
  }

  const sorted = spaces.data ? sortByVisit(spaces.data, visits) : [];
  const count = spaces.data?.length;

  // With no space at all there is no index to read, so the form is the page.
  useEffect(() => {
    if (spaces.isSuccess && spaces.data.length === 0) {
      setCreateOpen(true);
    }
  }, [spaces.isSuccess, spaces.data]);

  return (
    <div className="settle">
      <PageHeader
        title="Spaces"
        line={
          count !== undefined
            ? `${count} ${count === 1 ? "space" : "spaces"}`
            : undefined
        }
        actions={
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden size={15} className="shrink-0" />
            New space
          </Button>
        }
      />

      <div className="mt-4 rounded-card-lg border border-line bg-surface p-5 sm:p-6">
        <div
          aria-hidden
          className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 px-[18px] pb-2 md:grid-cols-[5rem_minmax(0,1fr)]"
        >
          <span className="label text-faint">key</span>
          <span className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 md:grid-cols-[minmax(0,1fr)_4rem_4rem_6rem]">
            <span className="label text-faint">space</span>
            <span className="label hidden text-right text-faint md:block">members</span>
            <span className="label hidden text-right text-faint md:block">types</span>
            <span className="label text-right text-faint">role</span>
          </span>
        </div>

        {spaces.isPending ? (
          <p className="border-b rule py-6 text-[13px] text-muted">Reading the index…</p>
        ) : spaces.isError ? (
          <div className="border-b rule py-6">
            <ErrorState
              error={spaces.error}
              subject="The index"
              onRetry={() => void spaces.refetch()}
            />
          </div>
        ) : sorted.length === 0 ? (
          <p className="max-w-[52ch] border-b rule py-6 text-muted">
            No spaces yet. Use New space to start one; you can invite people once it
            exists.
          </p>
        ) : (
          <ul className="mt-2 grid gap-1.5 rounded-[16px] bg-inset p-2">
            {sorted.map((space) => (
              <SpaceRow key={space.id} space={space} />
            ))}
          </ul>
        )}
      </div>

      <Dialog.Root open={createOpen} onOpenChange={setCreateOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 scrim" />
          <SheetViewport>
            <SheetPopup className="sm:w-[32rem]">
              <SheetHeader>
                <div className="min-w-0">
                  <SheetTitle>Start a space</SheetTitle>
                  <Dialog.Description className="mt-1 text-[length:var(--text-small)] leading-[var(--text-small--line-height)] text-muted">
                    A space holds its own types, records and members.
                  </Dialog.Description>
                </div>
                <SheetCloseButton label="Close new space" />
              </SheetHeader>
              <form className="flex min-h-0 flex-1 flex-col" onSubmit={onCreate}>
                <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto overscroll-contain px-4 py-3">
                  <TextField
                    label="Name"
                    name="name"
                    required
                    autoFocus
                    maxLength={200}
                    placeholder="Garden"
                    hint="Name it for what you track, not for the app."
                  />
                  <IconPicker label="Icon" value={icon} onChange={setIcon} />
                  <TimezonePicker
                    label="Timezone"
                    value={timezone}
                    zones={timezoneNames(timezone)}
                    onValueChange={setTimezone}
                    showDeviceZone={false}
                    hint="Due and overdue are calendar days in this zone."
                  />
                  <FormError message={create.error ? readError(create.error) : null} />
                </div>
                <SheetFooter className="flex justify-end">
                  <Button type="submit" disabled={create.isPending}>
                    {create.isPending ? "Creating…" : "Create space"}
                  </Button>
                </SheetFooter>
              </form>
            </SheetPopup>
          </SheetViewport>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
