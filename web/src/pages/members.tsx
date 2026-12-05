import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";

import {
  useCreateInvite,
  useInvites,
  useMe,
  useRemoveMember,
  useRevokeInvite,
  useSetMember,
  useSpace,
} from "@/api/queries";
import type { Invite, Member, Role, SpaceDetail } from "@/api/types";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ErrorState } from "@/components/error-state";
import { ThumbRow } from "@/components/handedness";
import { Button, FormError, SelectField, fieldFrame } from "@/components/ui/controls";
import { EmptyState, PageHeader, SectionRule } from "@/components/ui/page";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatDate, readError } from "@/lib/display";
import { useRouteMeta } from "@/lib/route";

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: "owner", label: "Owner" },
  { value: "editor", label: "Editor" },
  { value: "viewer", label: "Viewer" },
];

/** The ledger's leading glyph: the person's first letter, never a photo. */
function MemberAvatar({ name }: { name: string }) {
  const initial = name.trim().charAt(0).toUpperCase() || "?";
  return (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line font-mono text-[11px] text-muted"
    >
      {initial}
    </span>
  );
}

/** `/s/:spaceId/members` — people, their roles and the owner's invites. */
export function MembersPage() {
  const { spaceId } = useParams();
  const space = useSpace(spaceId);
  const me = useMe();

  useRouteMeta("Members");

  const detail = space.data;
  if (!detail) {
    if (space.isError) {
      return (
        <ErrorState
          error={space.error}
          subject="Members"
          onRetry={() => void space.refetch()}
        />
      );
    }
    return <p className="text-[13px] text-muted">Reading the space…</p>;
  }

  const owner = detail.role === "owner";

  return (
    <div className="settle max-w-[76rem]">
      <Breadcrumbs
        items={[{ label: detail.name, to: `/s/${detail.id}` }, { label: "Members" }]}
      />

      <PageHeader
        title="Members"
        line={`${detail.members.length} ${detail.members.length === 1 ? "member" : "members"}`}
        actions={
          owner ? (
            <Button variant="glass" render={<a href="#invites" />}>
              Invite people
            </Button>
          ) : undefined
        }
      />

      <dl className="mt-6 grid gap-x-6 gap-y-3 rounded-card-lg border border-line bg-surface p-5 sm:grid-cols-[8rem_minmax(0,1fr)] sm:p-6">
        <dt className="label">Space id</dt>
        <dd className="font-mono text-data break-all text-muted">{detail.id}</dd>
        <dt className="label">Created</dt>
        <dd className="font-mono text-data text-muted">{formatDate(detail.created_at, detail.timezone)}</dd>
        <dt className="label">Types</dt>
        <dd className="font-mono text-data tnum text-muted">{detail.type_count}</dd>
      </dl>

      <MemberList
        spaceId={detail.id}
        detail={detail}
        owner={owner}
        currentUser={me.data?.id}
      />

      {owner ? <InvitePanel spaceId={detail.id} timeZone={detail.timezone} /> : null}

      {!owner ? (
        <p className="mt-8 border-t rule pt-4 text-[13px] text-muted">
          Only an owner can invite or change roles.
        </p>
      ) : null}
    </div>
  );
}

function MemberList({
  spaceId,
  detail,
  owner,
  currentUser,
}: {
  spaceId: string;
  detail: SpaceDetail;
  owner: boolean;
  currentUser: string | undefined;
}) {
  const setMember = useSetMember(spaceId);
  const removeMember = useRemoveMember(spaceId);
  const navigate = useNavigate();
  const toast = useToast();
  const [removing, setRemoving] = useState<string | null>(null);
  // The server refuses to leave a space ownerless; saying so beats an error
  // after the tap.
  const ownerCount = detail.members.filter((member) => member.role === "owner").length;

  function changeRole(member: Member, role: Role) {
    if (role === member.role || !owner) {
      return;
    }
    setMember.mutate(
      { user: member.user, role },
      {
        onSuccess: () => toast.showToast(`${member.name} is now ${role}.`),
        onError: (error) => toast.showToast(readError(error), "danger"),
      },
    );
  }

  function confirmRemoval(member: Member) {
    removeMember.mutate(member.user, {
      onSuccess: () => {
        setRemoving(null);
        toast.showToast(`Removed ${member.name}.`);
        if (member.user === currentUser) {
          navigate("/");
        }
      },
      onError: (error) => toast.showToast(readError(error), "danger"),
    });
  }

  return (
    <section aria-labelledby="members" className="mt-8 rounded-card-lg border border-line bg-surface p-5 sm:p-6">
      <SectionRule id="members" title="Members" count={detail.members.length} />
      <ul className="mt-3 grid grid-cols-1 gap-1.5 rounded-[20px] bg-inset p-2">
        {detail.members.map((member) => {
          const self = member.user === currentUser;
          const saving = setMember.isPending && setMember.variables?.user === member.user;
          const removingThis = removing === member.user;
          const lastOwner = member.role === "owner" && ownerCount <= 1;
          return (
            <li
              key={member.user}
              className="grid gap-2 rounded-[12px] bg-surface px-3 py-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <span className="flex min-w-0 items-center gap-3">
                  <MemberAvatar name={member.name} />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px]">
                      {member.name}
                      {self ? <span className="label ml-2">you</span> : null}
                    </span>
                    <span className="block font-mono text-[11px] break-all text-muted">
                      {member.email ?? member.user}
                    </span>
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {saving ? <span className="label">saving</span> : null}
                  {owner ? (
                    <select
                      aria-label={`Role for ${member.name}`}
                      className={cn(
                        fieldFrame,
                        "h-8 w-auto px-2 text-[13px] pointer-coarse:h-11",
                      )}
                      value={member.role}
                      disabled={saving || removeMember.isPending || lastOwner}
                      title={
                        lastOwner ? "The last owner cannot be removed or step down" : undefined
                      }
                      onChange={(event) => changeRole(member, event.target.value as Role)}
                    >
                      {ROLE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="label w-14 text-right">{member.role}</span>
                  )}
                  {owner && !removingThis ? (
                    <Button
                      variant="ghost"
                      className="min-h-8 px-3 text-[13px] pointer-coarse:min-h-11"
                      disabled={lastOwner}
                      title={
                        lastOwner ? "The last owner cannot be removed or step down" : undefined
                      }
                      onClick={() => setRemoving(member.user)}
                    >
                      Remove
                    </Button>
                  ) : null}
                </span>
              </div>

              {owner && lastOwner ? (
                <p className="text-data text-faint">
                  The last owner cannot be removed or step down. Make someone else an owner
                  first.
                </p>
              ) : null}

              {owner && removingThis ? (
                <div
                  role="group"
                  aria-label={`Remove ${member.name}`}
                  className="flex flex-wrap items-center gap-3 border-l border-danger pl-3"
                >
                  <p className="text-[13px] text-muted">
                    {self
                      ? "Remove yourself? You will lose access to this space and its files."
                      : `Remove ${member.name}? They will lose access to this space.`}
                  </p>
                  <ThumbRow className="flex-wrap items-center gap-2 lg:justify-start">
                    <Button
                      variant="destructive"
                      className="min-h-8 px-3 text-[13px] pointer-coarse:min-h-11"
                      disabled={removeMember.isPending}
                      onClick={() => confirmRemoval(member)}
                    >
                      {removeMember.isPending ? "Removing…" : "Remove member"}
                    </Button>
                    <Button
                      variant="ghost"
                      className="min-h-8 px-3 text-[13px] pointer-coarse:min-h-11"
                      disabled={removeMember.isPending}
                      onClick={() => setRemoving(null)}
                    >
                      Cancel
                    </Button>
                  </ThumbRow>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function inviteUrl(code: string): string {
  return `${window.location.origin}/join/${code}`;
}

function InvitePanel({ spaceId, timeZone }: { spaceId: string; timeZone: string }) {
  const invites = useInvites(spaceId, true);
  const create = useCreateInvite(spaceId);
  const revoke = useRevokeInvite(spaceId);
  const toast = useToast();
  const [role, setRole] = useState<Role>("editor");

  const pending = (invites.data ?? []).filter((invite) => invite.used_at === null);
  const used = (invites.data ?? []).filter((invite) => invite.used_at !== null);

  return (
    <section aria-labelledby="invites-heading" id="invites" className="mt-8 scroll-mt-6 rounded-card-lg border border-line bg-surface p-5 sm:p-6">
      <SectionRule
        id="invites-heading"
        title="Invite people"
        count={`${pending.length} pending`}
      />

      <form
        className="mt-4 grid gap-3 rounded-[16px] bg-raised p-3.5 sm:grid-cols-[12rem_auto_minmax(0,1fr)] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate(role, {
            onSuccess: () => toast.showToast("Invite created."),
          });
        }}
      >
        <SelectField
          label="Role"
          value={role}
          options={ROLE_OPTIONS.map((option) => ({
            value: option.value,
            label: option.label,
          }))}
          onValueChange={(value) => setRole(value as Role)}
          disabled={create.isPending}
        />
        <Button
          type="submit"
          className="min-h-10 px-4 text-[13px]"
          disabled={create.isPending}
        >
          {create.isPending ? "Creating…" : "Create invite"}
        </Button>
        <div>
          <FormError message={create.error ? readError(create.error) : null} />
        </div>
      </form>

      {invites.isPending ? (
        <p className="mt-4 border-t rule pt-3 text-[13px] text-muted">Reading invites…</p>
      ) : invites.isError ? (
        <div className="mt-4 border-t rule pt-3">
          <ErrorState
            error={invites.error}
            subject="Invites"
            onRetry={() => void invites.refetch()}
          />
        </div>
      ) : (
        <>
          <InviteList
            title="Pending"
            invites={pending}
            timeZone={timeZone}
            empty="No unused invites. Create one above and copy its link."
            onRevoke={(code) => {
              revoke.mutate(code, {
                onSuccess: () => toast.showToast("Invite revoked."),
                onError: (error) => toast.showToast(readError(error), "danger"),
              });
            }}
            revoking={revoke.isPending ? revoke.variables : undefined}
          />
          {used.length > 0 ? (
            <InviteList
              title="Used"
              invites={used}
              timeZone={timeZone}
              empty=""
              onRevoke={undefined}
              revoking={undefined}
            />
          ) : null}
        </>
      )}
    </section>
  );
}

function InviteList({
  title,
  invites,
  timeZone,
  empty,
  onRevoke,
  revoking,
}: {
  title: string;
  invites: Invite[];
  timeZone: string;
  empty: string;
  onRevoke: ((code: string) => void) | undefined;
  revoking: string | undefined;
}) {
  return (
    <div className="mt-6">
      <SectionRule level={3} title={title} count={invites.length} />
      {invites.length === 0 ? (
        empty ? <EmptyState inline sentence={empty} /> : null
      ) : (
        <ul className="mt-3 grid grid-cols-1 gap-1.5 rounded-[20px] bg-inset p-2">
          {invites.map((invite) => (
            <InviteRow
              key={invite.code}
              invite={invite}
              timeZone={timeZone}
              onRevoke={onRevoke}
              revoking={revoking === invite.code}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function InviteRow({
  invite,
  timeZone,
  onRevoke,
  revoking,
}: {
  invite: Invite;
  timeZone: string;
  onRevoke: ((code: string) => void) | undefined;
  revoking: boolean;
}) {
  const toast = useToast();
  const url = inviteUrl(invite.code);
  const input = useRef<HTMLInputElement | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.showToast("Invite link copied");
    } catch {
      // A blocked clipboard still leaves the link selectable by hand.
      input.current?.focus();
      input.current?.select();
    }
  }

  return (
    <li className="grid gap-2 rounded-[12px] bg-surface px-3 py-2.5">
      <ThumbRow className="flex-wrap items-center justify-between gap-2">
        <span className="flex items-baseline gap-2">
          <span className="label">{invite.role}</span>
          <span className="font-mono text-[11px] text-faint">
            {invite.used_at
              ? `used ${formatDate(invite.used_at, timeZone)}`
              : `created ${formatDate(invite.created_at, timeZone)}`}
          </span>
        </span>
        {onRevoke ? (
          <ThumbRow className="items-center gap-2">
            <Button
              variant="ghost"
              className="min-h-8 px-3 text-[13px] pointer-coarse:min-h-11"
              disabled={revoking}
              onClick={() => onRevoke(invite.code)}
            >
              {revoking ? "Revoking…" : "Revoke"}
            </Button>
            <Button
              variant="ghost"
              className="min-h-8 px-3 text-[13px] pointer-coarse:min-h-11"
              onClick={() => void copy()}
            >
              Copy link
            </Button>
          </ThumbRow>
        ) : null}
      </ThumbRow>
      <input
        ref={input}
        readOnly
        aria-label={`Invite link for ${invite.code}`}
        value={url}
        onFocus={(event) => event.currentTarget.select()}
        className="w-full rounded-[10px] border border-line-interactive/70 bg-raised/40 px-3 py-2 font-mono text-[11px] text-muted"
      />
    </li>
  );
}
