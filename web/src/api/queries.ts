import { useMutation, useQuery, useQueryClient, useQueries } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import { ApiError, downloadFile, isUnauthenticated, request, sendCsv, sendFile } from "@/api/client";
import type {
  Agenda,
  AgendaQuery,
  ComputeDef,
  CreateInviteResult,
  CreateView,
  CsvImportResult,
  CsvPreview,
  DuplicateObjectInput,
  Filter,
  Invite,
  Library,
  ObjectDetail,
  ObjectList,
  ObjectsQuery,
  PromoteFinishResult,
  PromoteLinksResult,
  PromotePlan,
  PromoteRequest,
  PromoteTargetsResult,
  PropertyDef,
  PropertyDisplay,
  PropertyFormat,
  PropertyValidation,
  QueryDef,
  QueryResults,
  RecordLayout,
  Revision,
  Role,
  SearchResponse,
  Sort,
  SpaceActivity,
  SpaceDetail,
  SpaceGraph,
  SpaceSummary,
  Session,
  TrashItem,
  TypeDef,
  TypeProperty,
  TypeSummary,
  UpdateMe,
  UpdateView,
  UploadedFile,
  User,
  Uuid,
  ValueJson,
} from "@/api/types";
import { readError } from "@/lib/display";
import { filterParam } from "@/lib/filter";

export const queryKeys = {
  me: ["me"] as const,
  spaces: ["spaces"] as const,
  space: (id: string) => ["space", id] as const,
  types: (id: string) => ["space", id, "types"] as const,
  type: (id: string, key: string) => ["space", id, "type", key] as const,
  properties: (id: string) => ["space", id, "properties"] as const,
  objects: (id: string, query: ObjectsQuery) => ["space", id, "objects", query] as const,
  objectsPrefix: (id: string) => ["space", id, "objects"] as const,
  matches: (id: string, query: ObjectsQuery) => ["space", id, "matches", query] as const,
  agenda: (id: string, query: AgendaQuery) => ["space", id, "agenda", query] as const,
  object: (id: string, objectId: string) => ["space", id, "object", objectId] as const,
  history: (id: string, objectId: string) =>
    ["space", id, "object", objectId, "history"] as const,
  trash: (id: string) => ["space", id, "trash"] as const,
  library: (id: string) => ["library", id] as const,
  invites: (id: string) => ["space", id, "invites"] as const,
  relation: (id: string, type: string, filter = "") =>
    ["space", id, "relation", type, filter] as const,
  graph: (id: string) => ["space", id, "graph"] as const,
  activity: (id: string) => ["space", id, "activity"] as const,
  queries: (id: string) => ["space", id, "queries"] as const,
  queryResults: (id: string, key: string, limit: number) =>
    ["space", id, "query-results", key, limit] as const,
  search: (id: string, query: string, limit?: number) =>
    ["space", id, "search", query, limit ?? null] as const,
};

/** The signed-in user, or `null` when the request had no live session. */
export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async (): Promise<User | null> => {
      try {
        return await request<User>("/api/auth/me");
      } catch (error) {
        if (isUnauthenticated(error)) {
          return null;
        }
        throw error;
      }
    },
    retry: false,
    staleTime: 30_000,
  });
}

/**
 * Updates the reader's own theme; the response replaces the cached account.
 *
 * The cache takes the change before the request, because the room is painted
 * from `me`: a profile theme must recolor the page on the click, not one round
 * trip later. A refusal restores the account the reader saw.
 */
export function useUpdateMe() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateMe) =>
      request<User>("/api/auth/me", { method: "PATCH", body: input }),
    onMutate: async (input) => {
      await client.cancelQueries({ queryKey: queryKeys.me });
      const previous = client.getQueryData<User | null>(queryKeys.me);
      if (previous) {
        client.setQueryData<User>(queryKeys.me, {
          ...previous,
          ...(input.accent !== undefined ? { accent: input.accent } : {}),
          ...(input.accent_override !== undefined
            ? { accent_override: input.accent_override }
            : {}),
        });
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) {
        client.setQueryData(queryKeys.me, context.previous);
      }
    },
    onSuccess: (user) => {
      client.setQueryData(queryKeys.me, user);
    },
  });
}

export function useSpaces(enabled = true) {
  return useQuery({
    queryKey: queryKeys.spaces,
    queryFn: () => request<SpaceSummary[]>("/api/spaces"),
    enabled,
  });
}

export function useSpace(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.space(id ?? ""),
    queryFn: () => request<SpaceDetail>(`/api/spaces/${id}`),
    enabled: Boolean(id),
  });
}

interface Credentials {
  email: string;
  password: string;
}

interface Registration extends Credentials {
  name: string;
  invite?: string;
}

/** Every auth success seeds the same two caches, so a reload is not needed. */
function useSessionMutation<TInput>(path: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: TInput) => request<Session>(path, { method: "POST", body: input }),
    onSuccess: (session) => {
      client.setQueryData(queryKeys.me, session.user);
      client.setQueryData(queryKeys.spaces, session.spaces);
    },
  });
}

export function useLogin() {
  return useSessionMutation<Credentials>("/api/auth/login");
}

export function useRegister() {
  return useSessionMutation<Registration>("/api/auth/register");
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => request<void>("/api/auth/logout", { method: "POST" }),
    onSettled: () => {
      client.removeQueries({ queryKey: queryKeys.me });
      client.removeQueries({ queryKey: queryKeys.spaces });
      client.clear();
    },
  });
}

interface NewSpace {
  name: string;
  icon?: string;
  timezone?: string;
}

export function useCreateSpace() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: NewSpace) =>
      request<SpaceDetail>("/api/spaces", { method: "POST", body: input }),
    onSuccess: (space) => {
      client.setQueryData(queryKeys.space(space.id), space);
      void client.invalidateQueries({ queryKey: queryKeys.spaces });
    },
  });
}

export interface UpdateSpace {
  name?: string;
  icon?: string | null;
  /** A preset id, or `null` for Lichen; omitted leaves it alone. */
  accent?: string | null;
  timezone?: string;
  /** A type key, or `null` to withdraw the daily page; omitted leaves it alone. */
  daily_type?: string | null;
}

/** Space settings: name, icon, the shared accent, the calendar-day zone and the daily type. */
export function useUpdateSpace(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateSpace) =>
      request<SpaceDetail>(`/api/spaces/${spaceId}`, { method: "PATCH", body: input }),
    onSuccess: (space) => {
      client.setQueryData(queryKeys.space(spaceId), space);
      void client.invalidateQueries({ queryKey: queryKeys.spaces });
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
    },
  });
}

/** Deletes the space and its files; `confirm` must repeat the space's name. */
export function useDeleteSpace(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { confirm: string }) =>
      request<void>(`/api/spaces/${spaceId}`, { method: "DELETE", body: input }),
    onSuccess: () => {
      client.removeQueries({ queryKey: queryKeys.space(spaceId) });
      void client.invalidateQueries({ queryKey: queryKeys.spaces });
    },
  });
}

/** An owner's pending and used invites; the route itself is owner-only. */
export function useInvites(spaceId: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.invites(spaceId),
    queryFn: () => request<Invite[]>(`/api/spaces/${spaceId}/invites`),
    enabled,
  });
}

export function useCreateInvite(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (role: Role) =>
      request<CreateInviteResult>(`/api/spaces/${spaceId}/invites`, {
        method: "POST",
        body: { role },
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.invites(spaceId) });
    },
  });
}

export function useRevokeInvite(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      request<void>(`/api/spaces/${spaceId}/invites/${code}`, { method: "DELETE" }),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: queryKeys.invites(spaceId) });
    },
  });
}

/** The server returns the whole space detail, so the member list updates at once. */
export function useSetMember(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { user: Uuid; role: Role }) =>
      request<SpaceDetail>(`/api/spaces/${spaceId}/members/${input.user}`, {
        method: "POST",
        body: { role: input.role },
      }),
    onSuccess: (space) => {
      client.setQueryData(queryKeys.space(spaceId), space);
      void client.invalidateQueries({ queryKey: queryKeys.spaces });
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
    },
  });
}

export function useRemoveMember(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (user: Uuid) =>
      request<void>(`/api/spaces/${spaceId}/members/${user}`, { method: "DELETE" }),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: queryKeys.spaces });
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
    },
  });
}

export function useTypes(spaceId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.types(spaceId ?? ""),
    queryFn: () => request<TypeSummary[]>(`/api/spaces/${spaceId}/types`),
    enabled: Boolean(spaceId),
  });
}

/** What was written in this space last, and which keys each write changed. */
export function useSpaceActivity(spaceId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.activity(spaceId ?? ""),
    queryFn: () => request<SpaceActivity>(`/api/spaces/${spaceId}/activity`),
    enabled: Boolean(spaceId),
  });
}

/** Every saved cross-type query in the space, in key order. */
export function useSavedQueries(spaceId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.queries(spaceId ?? ""),
    queryFn: () => request<QueryDef[]>(`/api/spaces/${spaceId}/queries`),
    enabled: Boolean(spaceId),
  });
}

/**
 * One saved query's merged rows. The key carries the limit, so growing the
 * page replaces the read instead of stacking a second one beside it.
 */
export function useQueryResults(
  spaceId: string | undefined,
  key: string | undefined,
  limit = 100,
) {
  return useQuery({
    queryKey: queryKeys.queryResults(spaceId ?? "", key ?? "", limit),
    queryFn: () =>
      request<QueryResults>(
        `/api/spaces/${spaceId}/queries/${key}/results?limit=${limit}`,
      ),
    enabled: Boolean(spaceId && key),
    placeholderData: (previous) => previous,
  });
}

export interface NewQuery {
  name: string;
  types: string[];
  filter?: Filter;
  sorts?: Sort[];
}

export interface UpdateQuery {
  name?: string;
  types?: string[];
  filter?: Filter;
  sorts?: Sort[];
}

/** A fresh query lands in the saved list before the space refetch resolves. */
function seedQuery(
  client: QueryClient,
  spaceId: string,
  change: (queries: QueryDef[]) => QueryDef[],
) {
  client.setQueryData<QueryDef[]>(queryKeys.queries(spaceId), (current) =>
    current ? change(current) : current,
  );
  void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
}

export function useCreateQuery(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: NewQuery) =>
      request<QueryDef>(`/api/spaces/${spaceId}/queries`, {
        method: "POST",
        body: input,
      }),
    onSuccess: (query) => seedQuery(client, spaceId, (current) => [...current, query]),
  });
}

export function useUpdateQuery(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ key, ...input }: UpdateQuery & { key: string }) =>
      request<QueryDef>(`/api/spaces/${spaceId}/queries/${key}`, {
        method: "PATCH",
        body: input,
      }),
    onSuccess: (query) =>
      seedQuery(client, spaceId, (current) =>
        current.map((entry) => (entry.key === query.key ? query : entry)),
      ),
  });
}

export function useDeleteQuery(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (key: string) =>
      request<void>(`/api/spaces/${spaceId}/queries/${key}`, { method: "DELETE" }),
    onSuccess: (_result, key) =>
      seedQuery(client, spaceId, (current) => current.filter((entry) => entry.key !== key)),
  });
}

/** The whole space's records and edges; only the space graph asks for it. */
export function useSpaceGraph(spaceId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.graph(spaceId ?? ""),
    queryFn: () => request<SpaceGraph>(`/api/spaces/${spaceId}/graph`),
    enabled: Boolean(spaceId && enabled),
  });
}

export function useType(spaceId: string | undefined, key: string | undefined) {
  return useQuery({
    queryKey: queryKeys.type(spaceId ?? "", key ?? ""),
    queryFn: () => request<TypeDef>(`/api/spaces/${spaceId}/types/${key}`),
    enabled: Boolean(spaceId && key),
  });
}

export function useProperties(spaceId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.properties(spaceId ?? ""),
    queryFn: () => request<PropertyDef[]>(`/api/spaces/${spaceId}/properties`),
    enabled: Boolean(spaceId),
  });
}

export interface NewType {
  name: string;
  name_plural?: string;
  icon?: string;
  description?: string;
  schedule?: boolean;
}

export interface UpdateType {
  name?: string;
  name_plural?: string;
  /** `null` clears the icon; omitting the field leaves it alone. */
  icon?: string | null;
  description?: string;
  schedule?: boolean;
  properties?: TypeProperty[];
  /** `null` restores membership order. */
  layout?: RecordLayout | null;
}

/** Every write can change counts and definitions, so refresh the whole space. */
function useSpaceMutation<TInput, TResult>(
  spaceId: string,
  mutationFn: (input: TInput) => Promise<TResult>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.space(spaceId) }),
  });
}

export function useCreateType(spaceId: string) {
  return useSpaceMutation<NewType, TypeDef>(spaceId, (input) =>
    request<TypeDef>(`/api/spaces/${spaceId}/types`, { method: "POST", body: input }),
  );
}

export function useUpdateType(spaceId: string, key: string) {
  return useSpaceMutation<UpdateType, TypeDef>(spaceId, (input) =>
    request<TypeDef>(`/api/spaces/${spaceId}/types/${key}`, {
      method: "PATCH",
      body: input,
    }),
  );
}

/** Every view write returns the whole type; seed it so tabs and keys never lag. */
function useViewMutation<TInput>(
  spaceId: string,
  typeKey: string,
  mutationFn: (input: TInput) => Promise<TypeDef>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (detail) => {
      client.setQueryData(queryKeys.type(spaceId, typeKey), detail);
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
    },
  });
}

function patchView(
  spaceId: string,
  typeKey: string,
  viewKey: string,
  input: UpdateView,
): Promise<TypeDef> {
  return request<TypeDef>(`/api/spaces/${spaceId}/types/${typeKey}/views/${viewKey}`, {
    method: "PATCH",
    body: input,
  });
}

/**
 * A layout-only view write: widths, column order and column visibility change
 * what the table paints, never which rows it holds. The type cache is seeded
 * from the response and the objects cache is left alone, so a resize never
 * refetches or dims the table.
 */
export function useUpdateViewLayout(spaceId: string, typeKey: string, viewKey: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateView) => patchView(spaceId, typeKey, viewKey, input),
    onSuccess: (detail) => {
      client.setQueryData(queryKeys.type(spaceId, typeKey), detail);
    },
  });
}

/** Creates a view; the returned type detail carries the minted key. */
export function useCreateView(spaceId: string, typeKey: string) {
  return useViewMutation<CreateView>(spaceId, typeKey, (input) =>
    request<TypeDef>(`/api/spaces/${spaceId}/types/${typeKey}/views`, {
      method: "POST",
      body: input,
    }),
  );
}

/** Renames or reconfigures one view; the key and kind stay fixed. */
export function useUpdateView(spaceId: string, typeKey: string, viewKey: string) {
  return useViewMutation<UpdateView>(spaceId, typeKey, (input) =>
    patchView(spaceId, typeKey, viewKey, input),
  );
}

/** Deletes a view; the server refuses the last one and promotes a default. */
export function useDeleteView(spaceId: string, typeKey: string) {
  return useViewMutation<string>(spaceId, typeKey, (viewKey) =>
    request<TypeDef>(`/api/spaces/${spaceId}/types/${typeKey}/views/${viewKey}`, {
      method: "DELETE",
    }),
  );
}

/** Makes one view the default; the server keeps it idempotent. */
export function useSetDefaultView(spaceId: string, typeKey: string) {
  return useViewMutation<string>(spaceId, typeKey, (viewKey) =>
    request<TypeDef>(`/api/spaces/${spaceId}/types/${typeKey}/views/${viewKey}/default`, {
      method: "POST",
    }),
  );
}

/**
 * Moves one view to a 0-based slot in the type's view list. The order lives in
 * the type file, so it is shared space state; the default stays its own key.
 */
export function useMoveView(spaceId: string, typeKey: string) {
  return useViewMutation<MoveViewInput>(spaceId, typeKey, ({ key, position }) =>
    request<TypeDef>(`/api/spaces/${spaceId}/types/${typeKey}/views/${key}/move`, {
      method: "POST",
      body: { position },
    }),
  );
}

export interface MoveViewInput {
  key: string;
  /** The 0-based slot the view lands in after the write. */
  position: number;
}

/** One option as a write takes it; the key is absent only for a new option. */
export interface OptionInput {
  key?: string;
  name: string;
  color?: string;
}

export interface NewProperty {
  name: string;
  format: PropertyFormat;
  options?: OptionInput[];
  target_type?: string;
  multi?: boolean;
  /** Present only for a calculated property; the format is its result. */
  compute?: ComputeDef;
  /** How the values read; omitted means plain. */
  display?: PropertyDisplay;
  /** What the values must satisfy; omitted means only the format's rules. */
  validation?: PropertyValidation;
  /** `relation` only: the targets a value may name. */
  target_filter?: Filter;
  /** `relation` only: one live record may link a given target. */
  one_to_one?: boolean;
}

export interface UpdateProperty {
  name?: string;
  options?: OptionInput[];
  /** Present only for an already-calculated property; the kind is fixed. */
  compute?: ComputeDef;
  /** `null` clears the block; leaving it out leaves it alone. */
  display?: PropertyDisplay | null;
  /** `null` clears the block; leaving it out leaves it alone. */
  validation?: PropertyValidation | null;
  /** `null` clears the filter; leaving it out leaves it alone. */
  target_filter?: Filter | null;
  /** One source per target; leaving it out leaves it alone. */
  one_to_one?: boolean;
  /** `relation` only: the target property shown beside the title; `null` clears. */
  preview?: string | null;
}

export function useCreateProperty(spaceId: string) {
  return useSpaceMutation<NewProperty, PropertyDef>(spaceId, (input) =>
    request<PropertyDef>(`/api/spaces/${spaceId}/properties`, {
      method: "POST",
      body: input,
    }),
  );
}

export function useUpdateProperty(spaceId: string, key: string) {
  return useSpaceMutation<UpdateProperty, PropertyDef>(spaceId, (input) =>
    request<PropertyDef>(`/api/spaces/${spaceId}/properties/${key}`, {
      method: "PATCH",
      body: input,
    }),
  );
}

/** Renames a property key everywhere; the display name is untouched. */
export function useRenameProperty(spaceId: string, key: string) {
  return useSpaceMutation<string, PropertyDef>(spaceId, (next) =>
    request<PropertyDef>(`/api/spaces/${spaceId}/properties/${key}/rename`, {
      method: "POST",
      body: { key: next },
    }),
  );
}

/** The server trashes a type's records only when the caller says so. */
export function useDeleteType(spaceId: string, key: string) {
  return useSpaceMutation<boolean, void>(spaceId, (deleteObjects) =>
    request<void>(
      `/api/spaces/${spaceId}/types/${key}?delete_objects=${deleteObjects ? "true" : "false"}`,
      { method: "DELETE" },
    ),
  );
}

/** Forced deletion strips the key from records and records each drop in history. */
export function useDeleteProperty(spaceId: string, key: string) {
  return useSpaceMutation<boolean, void>(spaceId, (force) =>
    request<void>(
      `/api/spaces/${spaceId}/properties/${key}?force=${force ? "true" : "false"}`,
      { method: "DELETE" },
    ),
  );
}

/** Every type definition, sharing the per-type cache the schema page already fills. */
export function useTypeDetails(
  spaceId: string,
  keys: string[],
  enabled = true,
): { details: TypeDef[]; isPending: boolean; error: unknown } {
  const results = useQueries({
    queries: keys.map((key) => ({
      queryKey: queryKeys.type(spaceId, key),
      queryFn: () => request<TypeDef>(`/api/spaces/${spaceId}/types/${key}`),
      enabled,
    })),
  });
  return {
    details: results.flatMap((result) => (result.data ? [result.data] : [])),
    isPending: results.some((result) => result.isPending),
    error: results.find((result) => result.error)?.error,
  };
}

export interface PropertyUsageView {
  type: string;
  typeName: string;
  view: string;
  viewName: string;
  field: "group_by" | "date_property";
}

export interface PropertyUsage {
  /** Types whose property list names the key. */
  types: { key: string; name: string }[];
  /** Live records holding any value for the key. */
  records: number;
  /** Views whose structural field would break if the key vanished. */
  views: PropertyUsageView[];
  isPending: boolean;
  error: unknown;
}

/**
 * What deleting a property would touch.
 *
 * The server's 409 is authoritative; this read only lets the editor state the
 * usage before the user asks. Counts come from the list endpoint's filtered
 * total, so a hand-edited object that no type declares is still not counted as
 * a row of a type that never shows it.
 */
export function usePropertyUsage(
  spaceId: string,
  propertyKey: string,
  typeKeys: string[],
  enabled = true,
): PropertyUsage {
  const definitions = useTypeDetails(spaceId, typeKeys, enabled);
  const owners = definitions.details.filter((def) =>
    def.properties.some((member) => member.key === propertyKey),
  );
  const counts = useQueries({
    queries: owners.map((def) => ({
      queryKey: ["space", spaceId, "property-usage", propertyKey, def.key] as const,
      queryFn: () => {
        const params = new URLSearchParams({
          type: def.key,
          filter: JSON.stringify({
            op: "and",
            conditions: [{ property: propertyKey, condition: "is_not_empty" }],
          }),
          limit: "1",
        });
        return request<ObjectList>(`/api/spaces/${spaceId}/objects?${params}`);
      },
      enabled,
    })),
  });
  const views: PropertyUsageView[] = definitions.details.flatMap((def) =>
    def.views.flatMap<PropertyUsageView>((view) => {
      if (view.group_by === propertyKey) {
        return [
          {
            type: def.key,
            typeName: def.name,
            view: view.key,
            viewName: view.name,
            field: "group_by" as const,
          },
        ];
      }
      if (view.date_property === propertyKey) {
        return [
          {
            type: def.key,
            typeName: def.name,
            view: view.key,
            viewName: view.name,
            field: "date_property" as const,
          },
        ];
      }
      return [];
    }),
  );
  return {
    types: owners.map((def) => ({ key: def.key, name: def.name })),
    records: counts.reduce((sum, result) => sum + (result.data?.total ?? 0), 0),
    views,
    isPending: definitions.isPending || counts.some((result) => result.isPending),
    error: definitions.error ?? counts.find((result) => result.error)?.error,
  };
}

/** The list endpoint always takes its query in the URL; an empty filter is unfiltered. */
function objectsPath(spaceId: string, query: ObjectsQuery): string {
  const params = new URLSearchParams({ type: query.type });
  if (query.view) {
    params.set("view", query.view);
  }
  if (query.filter) {
    params.set("filter", JSON.stringify(query.filter));
  }
  if (query.sorts) {
    params.set("sorts", JSON.stringify(query.sorts));
  }
  if (query.q) {
    params.set("q", query.q);
  }
  if (query.limit !== undefined) {
    params.set("limit", String(query.limit));
  }
  if (query.offset !== undefined) {
    params.set("offset", String(query.offset));
  }
  return `/api/spaces/${spaceId}/objects?${params}`;
}

export function useObjects(spaceId: string | undefined, query: ObjectsQuery | undefined) {
  return useQuery({
    queryKey: queryKeys.objects(spaceId ?? "", query ?? { type: "" }),
    queryFn: () => request<ObjectList>(objectsPath(spaceId ?? "", query ?? { type: "" })),
    enabled: Boolean(spaceId && query?.type),
    placeholderData: (previous) => previous,
  });
}

/**
 * The ids of every record one condition matches, read a page at a time.
 *
 * A property filter has to see every match, not the first page: the server
 * caps one read at 500 rows, so this walks `has_more` until the set is whole.
 * The library narrows by these ids; it never needs the rows themselves.
 */
export function useMatchingRecordIds(
  spaceId: string | undefined,
  query: ObjectsQuery | undefined,
) {
  return useQuery({
    // Its own key: the value is an id list, not the object page it read.
    queryKey: queryKeys.matches(spaceId ?? "", query ?? { type: "" }),
    queryFn: async (): Promise<string[]> => {
      const ids: string[] = [];
      const base = query ?? { type: "" };
      for (let offset = 0; ; ) {
        const page = await request<ObjectList>(
          objectsPath(spaceId ?? "", { ...base, limit: 500, offset }),
        );
        ids.push(...page.objects.map((object) => object.id));
        if (!page.has_more) {
          return ids;
        }
        offset += page.limit;
      }
    },
    enabled: Boolean(spaceId && query?.type),
    placeholderData: (previous) => previous,
  });
}

/** The record read every surface uses; the same bytes whether cached or fresh. */
export function fetchObjectDetail(spaceId: string, objectId: string): Promise<ObjectDetail> {
  return request<ObjectDetail>(
    `/api/spaces/${spaceId}/objects/${objectId}?with=links,backlinks`,
  );
}

export function useObject(spaceId: string | undefined, objectId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.object(spaceId ?? "", objectId ?? ""),
    queryFn: () => fetchObjectDetail(spaceId ?? "", objectId ?? ""),
    enabled: Boolean(spaceId && objectId),
  });
}

/** The agenda read's query string; exactly one of `days` or `from`/`to`. */
function agendaSearch(query: AgendaQuery): string {
  const params = new URLSearchParams();
  if ("from" in query && "to" in query) {
    params.set("from", query.from);
    params.set("to", query.to);
  } else if (query.days !== undefined) {
    params.set("days", String(query.days));
  }
  if (query.types && query.types.length > 0) {
    params.set("types", query.types.join(","));
  }
  return params.toString();
}

/** The space's outstanding scheduled rows, classified in the space's timezone. */
export function useAgenda(spaceId: string | undefined, query: AgendaQuery) {
  return useQuery({
    queryKey: queryKeys.agenda(spaceId ?? "", query),
    queryFn: () => request<Agenda>(`/api/spaces/${spaceId}/agenda?${agendaSearch(query)}`),
    enabled: Boolean(spaceId),
  });
}

export function useHistory(spaceId: string | undefined, objectId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.history(spaceId ?? "", objectId ?? ""),
    queryFn: () => request<Revision[]>(`/api/spaces/${spaceId}/objects/${objectId}/history`),
    enabled: Boolean(spaceId && objectId),
  });
}

/**
 * Every stored attachment with the records that name it, plus the space's byte
 * totals. Owner and viewer both read it; only an owner may collect.
 */
export function useLibrary(spaceId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.library(spaceId ?? ""),
    queryFn: () => request<Library>(`/api/spaces/${spaceId}/files`),
    enabled: Boolean(spaceId),
  });
}

/** Removes the bytes no record, cover or body names; reports what it freed. */
export function useCollectGarbage(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () =>
      request<{ removed: number; freed_bytes: number }>(
        `/api/spaces/${spaceId}/files/gc`,
        { method: "POST" },
      ),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.library(spaceId) });
    },
  });
}

export function useTrash(spaceId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.trash(spaceId ?? ""),
    queryFn: () => request<TrashItem[]>(`/api/spaces/${spaceId}/trash`),
    enabled: Boolean(spaceId),
  });
}

/** Trashing, restoring and purging all change the space's lists and counts. */
export function useTrashObject(spaceId: string) {
  return useSpaceMutation<string, TrashItem>(spaceId, (id) =>
    request<TrashItem>(`/api/spaces/${spaceId}/objects/${id}`, { method: "DELETE" }),
  );
}

export function useRestoreObject(spaceId: string) {
  return useSpaceMutation<string, ObjectDetail>(spaceId, (id) =>
    request<ObjectDetail>(`/api/spaces/${spaceId}/objects/${id}/restore`, { method: "POST" }),
  );
}

export function usePurgeObject(spaceId: string) {
  return useSpaceMutation<string, void>(spaceId, (id) =>
    request<void>(`/api/spaces/${spaceId}/trash/${id}`, { method: "DELETE" }),
  );
}

export interface CreateObjectInput {
  type: string;
  title: string;
  icon?: string | null;
  properties?: Record<string, unknown>;
  body?: string;
}

export function useCreateObject(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateObjectInput) =>
      request<ObjectDetail>(`/api/spaces/${spaceId}/objects`, { method: "POST", body: input }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.objectsPrefix(spaceId) });
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
      void client.invalidateQueries({ queryKey: queryKeys.types(spaceId) });
    },
  });
}

export interface UpdateObjectInput {
  id: string;
  rev: number;
  title?: string;
  /** `null` clears the icon; leaving it out keeps the current one. */
  icon?: string | null;
  /** `null` clears the cover; leaving it out keeps the current one. */
  cover?: string | null;
  /** `null` returns the focal point to the centre; leaving it out keeps it. */
  cover_position?: string | null;
  /** `null` removes the key. */
  properties?: Record<string, unknown | null>;
  /** The markdown body, when this write carries one. */
  body?: string;
  /** What the optimistic row shows for each changed cell; `null` clears it. */
  cells?: Record<string, ValueJson | null>;
}

/** Replaces the cells the write carries, keeping every other column as it was. */
function mergeCells(
  values: Record<string, ValueJson>,
  cells: Record<string, ValueJson | null>,
): Record<string, ValueJson> {
  const next = { ...values };
  for (const [key, value] of Object.entries(cells)) {
    if (value === null) {
      delete next[key];
    } else {
      next[key] = value;
    }
  }
  return next;
}

/** Folds a server object back into the cached rows, so no refetch is needed. */
function applyObject(
  client: QueryClient,
  spaceId: string,
  object: ObjectDetail,
) {
  client.setQueryData<ObjectDetail>(queryKeys.object(spaceId, object.id), (current) => ({
    ...object,
    ...(object.links === undefined && current?.links !== undefined
      ? { links: current.links }
      : {}),
    ...(object.backlinks === undefined && current?.backlinks !== undefined
      ? { backlinks: current.backlinks }
      : {}),
  }));
  client.setQueriesData<ObjectList>({ queryKey: queryKeys.objectsPrefix(spaceId) }, (list) => {
    if (!list) {
      return list;
    }
    let changed = false;
    const objects = list.objects.map((row) => {
      if (row.id !== object.id) {
        return row;
      }
      changed = true;
      const values = { ...row.values };
      for (const key of Object.keys(values)) {
        const value = object.properties[key];
        if (value) {
          values[key] = value;
        } else {
          delete values[key];
        }
      }
      return {
        ...row,
        title: object.title,
        icon: object.icon,
        cover: object.cover,
        cover_position: object.cover_position,
        rev: object.rev,
        updated_at: object.updated_at,
        values,
        ...(object.schedule === undefined ? {} : { schedule: object.schedule }),
      };
    });
    return changed ? { ...list, objects } : list;
  });
}

/**
 * Stores one file's bytes and returns the path a value or a cover records.
 * Uploading is not a record write: nothing is invalidated and the caller
 * commits the returned path through its own draft or PATCH.
 */
export function useUploadFile(spaceId: string) {
  return useMutation({
    mutationFn: (file: File | Blob) =>
      sendFile<UploadedFile>(
        `/api/spaces/${spaceId}/files?name=${encodeURIComponent(fileNameOf(file))}`,
        file,
      ),
  });
}

/** A blob from a picker already carries its name; a bare blob does not. */
function fileNameOf(file: File | Blob): string {
  return file instanceof File && file.name !== "" ? file.name : "file.bin";
}

/**
 * A cell write: the row changes immediately, a refusal restores it.
 *
 * A stale `rev` is a conflict, not a retry: the caller shows the server's
 * sentence and the list refetches to the revision that actually won.
 */
export function useUpdateObject(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateObjectInput) =>
      request<ObjectDetail>(`/api/spaces/${spaceId}/objects/${input.id}`, {
        method: "PATCH",
        body: {
          rev: input.rev,
          ...(input.title === undefined ? {} : { title: input.title }),
          ...(input.icon === undefined ? {} : { icon: input.icon }),
          ...(input.cover === undefined ? {} : { cover: input.cover }),
          ...(input.cover_position === undefined
            ? {}
            : { cover_position: input.cover_position }),
          ...(input.properties === undefined ? {} : { properties: input.properties }),
          ...(input.body === undefined ? {} : { body: input.body }),
        },
      }),
    onMutate: async (input) => {
      await client.cancelQueries({ queryKey: queryKeys.objectsPrefix(spaceId) });
      const previous = client.getQueriesData<ObjectList>({
        queryKey: queryKeys.objectsPrefix(spaceId),
      });
      client.setQueriesData<ObjectList>(
        { queryKey: queryKeys.objectsPrefix(spaceId) },
        (list) => {
          if (!list) {
            return list;
          }
          const objects = list.objects.map((row) =>
            row.id === input.id
              ? {
                  ...row,
                  ...(input.title === undefined ? {} : { title: input.title }),
                  ...(input.icon === undefined
                    ? {}
                    : input.icon === null
                      ? { icon: undefined }
                      : { icon: input.icon }),
                  ...(input.cover === undefined
                    ? {}
                    : input.cover === null
                      ? { cover: undefined }
                      : { cover: input.cover }),
                  ...(input.cover_position === undefined
                    ? {}
                    : input.cover_position === null
                      ? { cover_position: undefined }
                      : { cover_position: input.cover_position }),
                  rev: row.rev + 1,
                  updated_at: new Date().toISOString(),
                  values: input.cells ? mergeCells(row.values, input.cells) : row.values,
                }
              : row,
          );
          return { ...list, objects };
        },
      );
      return { previous };
    },
    onError: (error, _input, context) => {
      for (const [key, data] of context?.previous ?? []) {
        client.setQueryData(key, data);
      }
      if (error instanceof ApiError && error.status === 409) {
        void client.invalidateQueries({ queryKey: queryKeys.objectsPrefix(spaceId) });
        void client.invalidateQueries({ queryKey: queryKeys.object(spaceId, _input.id) });
      }
    },
    onSuccess: (object) => {
      applyObject(client, spaceId, object);
      void client.invalidateQueries({ queryKey: queryKeys.object(spaceId, object.id) });
    },
  });
}

export interface CompleteObjectInput {
  id: string;
  rev: number;
  /** The full row when the caller already holds it, so Undo needs no extra read. */
  previous?: ObjectDetail;
}

/** The two values Complete may change, kept so the toast can restore them. */
export interface PreviousSchedule {
  due_date: unknown | null;
  last_completed_at: unknown | null;
}

export interface CompleteResult {
  object: ObjectDetail;
  previous: PreviousSchedule;
}

function previousSchedule(object: ObjectDetail): PreviousSchedule {
  return {
    due_date: object.properties.due_date?.value ?? null,
    last_completed_at: object.properties.last_completed_at?.value ?? null,
  };
}

/**
 * Records one completion. The server advances a recurring due date and writes
 * the revision; the space prefix is invalidated so every surface re-reads it.
 *
 * The returned `undo` writes the two prior schedule values back at the new
 * revision, which is why the mutation captures them before completing.
 */
export function useCompleteObject(spaceId: string) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (input: CompleteObjectInput): Promise<CompleteResult> => {
      const before =
        input.previous ??
        (await request<ObjectDetail>(`/api/spaces/${spaceId}/objects/${input.id}`));
      if (before.rev !== input.rev) {
        throw new ApiError(
          409,
          "conflict",
          "This record changed since it was loaded. Reload it to see the current version.",
          { current_rev: before.rev },
        );
      }
      const object = await request<ObjectDetail>(
        `/api/spaces/${spaceId}/objects/${input.id}/complete`,
        { method: "POST", body: { rev: input.rev } },
      );
      return { object, previous: previousSchedule(before) };
    },
    onSuccess: (result) => {
      applyObject(client, spaceId, result.object);
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
    },
    onError: (error, input) => {
      if (error instanceof ApiError && error.status === 409) {
        void client.invalidateQueries({ queryKey: queryKeys.objectsPrefix(spaceId) });
        void client.invalidateQueries({ queryKey: queryKeys.object(spaceId, input.id) });
      }
    },
  });

  const undo = useCallback(
    async (completed: ObjectDetail, previous: PreviousSchedule) => {
      const object = await request<ObjectDetail>(
        `/api/spaces/${spaceId}/objects/${completed.id}`,
        {
          method: "PATCH",
          body: {
            rev: completed.rev,
            properties: {
              due_date: previous.due_date,
              last_completed_at: previous.last_completed_at,
            },
          },
        },
      );
      applyObject(client, spaceId, object);
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
      return object;
    },
    [client, spaceId],
  );

  return { ...mutation, undo };
}

export interface SnoozeObjectInput {
  id: string;
  rev: number;
  days: number;
  /** The full record when the caller already holds it, so Undo needs no read. */
  previous?: ObjectDetail;
}

export interface SnoozeResult {
  object: ObjectDetail;
  /** The due date before the snooze, kept so the toast can put it back. */
  dueDateBefore: unknown | null;
}

/**
 * Postpones one scheduled record by a number of days. The server owns the
 * space's today, so the same row lands on the same date from any surface; the
 * space prefix is invalidated so the List, the Calendar and the badge re-read.
 *
 * The returned `undo` writes the previous due date back at the new revision,
 * exactly as a completion's Undo does.
 */
export function useSnoozeObject(spaceId: string) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (input: SnoozeObjectInput): Promise<SnoozeResult> => {
      const before =
        input.previous ??
        (await request<ObjectDetail>(`/api/spaces/${spaceId}/objects/${input.id}`));
      if (before.rev !== input.rev) {
        throw new ApiError(
          409,
          "conflict",
          "This record changed since it was loaded. Reload it to see the current version.",
          { current_rev: before.rev },
        );
      }
      const object = await request<ObjectDetail>(
        `/api/spaces/${spaceId}/objects/${input.id}/snooze`,
        { method: "POST", body: { rev: input.rev, days: input.days } },
      );
      return { object, dueDateBefore: before.properties.due_date?.value ?? null };
    },
    onSuccess: (result) => {
      applyObject(client, spaceId, result.object);
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
    },
    onError: (error, input) => {
      if (error instanceof ApiError && error.status === 409) {
        void client.invalidateQueries({ queryKey: queryKeys.objectsPrefix(spaceId) });
        void client.invalidateQueries({ queryKey: queryKeys.object(spaceId, input.id) });
      }
    },
  });

  const undo = useCallback(
    async (snoozed: ObjectDetail, dueDateBefore: unknown | null) => {
      const object = await request<ObjectDetail>(
        `/api/spaces/${spaceId}/objects/${snoozed.id}`,
        {
          method: "PATCH",
          body: {
            rev: snoozed.rev,
            properties: { due_date: dueDateBefore },
          },
        },
      );
      applyObject(client, spaceId, object);
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
      return object;
    },
    [client, spaceId],
  );

  return { ...mutation, undo };
}

export interface RelationChoice {
  id: string;
  title: string;
  type: string;
}

/**
 * The objects a relation cell may point at.
 *
 * A property with a `target_type` lists that type; an open relation lists every
 * type in the space. A relation that narrows its targets sends that filter, so
 * the picker and the write agree; a taken target is still offered, because the
 * refusal names its holder.
 */
export function useRelationChoices(
  spaceId: string | undefined,
  property: PropertyDef | undefined,
  enabled: boolean,
) {
  const types = useTypes(spaceId);
  const targetKeys = property?.target_type
    ? [property.target_type]
    : (types.data ?? []).map((type) => type.key);
  const filter = property?.target_filter ?? { op: "and", conditions: [] };
  const filterKey = filterParam(filter);
  const lists = useQueries({
    queries: (spaceId ? targetKeys : []).map((key) => ({
      queryKey: queryKeys.relation(spaceId ?? "", key, filterKey),
      queryFn: async () => {
        const params = new URLSearchParams({
          type: key,
          filter: filterKey,
          limit: "500",
        });
        return request<ObjectList>(`/api/spaces/${spaceId}/objects?${params}`);
      },
      enabled: enabled && Boolean(spaceId),
    })),
  });

  const choices: RelationChoice[] = [];
  for (const list of lists) {
    for (const object of list.data?.objects ?? []) {
      choices.push({ id: object.id, title: object.title, type: object.type });
    }
  }
  const loading = types.isPending || lists.some((list) => list.isPending);
  return { choices, loading };
}


/**
 * The space-wide ranked search. The caller debounces its input, so every query
 * here is one the user paused on; the server owns the order and the snippet.
 */
export function useSearch(spaceId: string | undefined, query: string, limit?: number) {
  const q = query.trim();
  const params = new URLSearchParams({ q });
  if (limit !== undefined) {
    params.set("limit", String(limit));
  }
  return useQuery({
    queryKey: queryKeys.search(spaceId ?? "", q, limit),
    queryFn: ({ signal }) =>
      request<SearchResponse>(`/api/spaces/${spaceId}/search?${params}`, { signal }),
    enabled: Boolean(spaceId && q),
    placeholderData: (previous) => previous,
  });
}

/** A duplicate is an ordinary create, so the returned detail is a new object. */
export function useDuplicateObject(spaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: DuplicateObjectInput) =>
      request<ObjectDetail>(`/api/spaces/${spaceId}/objects/${input.id}/duplicate`, {
        method: "POST",
        body: input.title === undefined ? {} : { title: input.title },
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.objectsPrefix(spaceId) });
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
      void client.invalidateQueries({ queryKey: queryKeys.types(spaceId) });
    },
  });
}

export interface BulkTarget {
  id: Uuid;
  rev: number;
}

export interface BulkFailure {
  id: Uuid;
  message: string;
}

/** The per-record outcome of a fan-out; there is no batch route. */
export interface BulkResult {
  succeeded: Uuid[];
  failed: BulkFailure[];
}

async function fanOut<T>(
  items: readonly T[],
  idOf: (item: T) => Uuid,
  run: (item: T) => Promise<Uuid>,
): Promise<BulkResult> {
  const results = await Promise.allSettled(items.map(run));
  const succeeded: Uuid[] = [];
  const failed: BulkFailure[] = [];
  results.forEach((result, index) => {
    const item = items[index];
    if (item === undefined) {
      return;
    }
    if (result.status === "fulfilled") {
      succeeded.push(result.value);
    } else {
      failed.push({ id: idOf(item), message: readError(result.reason) });
    }
  });
  return { succeeded, failed };
}

/** Bulk writes are truthful counts, not optimistic row rewrites. */
function useBulkMutation<TInput>(
  spaceId: string,
  mutationFn: (input: TInput) => Promise<BulkResult>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => {
      void client.invalidateQueries({ queryKey: queryKeys.objectsPrefix(spaceId) });
      void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
    },
  });
}

export function useBulkUpdateObjects(spaceId: string) {
  return useBulkMutation<{
    targets: BulkTarget[];
    properties: Record<string, unknown | null>;
  }>(spaceId, ({ targets, properties }) =>
    fanOut(
      targets,
      (target) => target.id,
      async (target) => {
        await request<ObjectDetail>(`/api/spaces/${spaceId}/objects/${target.id}`, {
          method: "PATCH",
          body: { rev: target.rev, properties },
        });
        return target.id;
      },
    ),
  );
}

export function useBulkTrashObjects(spaceId: string) {
  return useBulkMutation<Uuid[]>(spaceId, (ids) =>
    fanOut(
      ids,
      (id) => id,
      async (id) => {
        await request<TrashItem>(`/api/spaces/${spaceId}/objects/${id}`, { method: "DELETE" });
        return id;
      },
    ),
  );
}

export function useBulkRestoreObjects(spaceId: string) {
  return useBulkMutation<Uuid[]>(spaceId, (ids) =>
    fanOut(
      ids,
      (id) => id,
      async (id) => {
        await request<ObjectDetail>(`/api/spaces/${spaceId}/objects/${id}/restore`, {
          method: "POST",
        });
        return id;
      },
    ),
  );
}

/** Purging is permanent; the caller still owes an explicit typed confirmation. */
export function useBulkPurgeObjects(spaceId: string) {
  return useBulkMutation<Uuid[]>(spaceId, (ids) =>
    fanOut(
      ids,
      (id) => id,
      async (id) => {
        await request<void>(`/api/spaces/${spaceId}/trash/${id}`, { method: "DELETE" });
        return id;
      },
    ),
  );
}

/** Succeeds with the created ids, so Undo can trash exactly what this made. */
export function useBulkDuplicateObjects(spaceId: string) {
  return useBulkMutation<DuplicateObjectInput[]>(spaceId, (inputs) =>
    fanOut(
      inputs,
      (input) => input.id,
      async (input) => {
        const created = await request<ObjectDetail>(
          `/api/spaces/${spaceId}/objects/${input.id}/duplicate`,
          {
            method: "POST",
            body: input.title === undefined ? {} : { title: input.title },
          },
        );
        return created.id;
      },
    ),
  );
}

/** A dry run parses and validates the file; it never writes. */
export function useCsvPreview(spaceId: string, typeKey: string) {
  return useMutation({
    mutationFn: ({ file, signal }: { file: File; signal?: AbortSignal }) =>
      sendCsv<CsvPreview>(
        `/api/spaces/${spaceId}/types/${typeKey}/import?dry_run=true`,
        file,
        signal ? { signal } : {},
      ),
  });
}

/** A commit refuses every problem; a partial I/O failure still refreshes the space. */
export function useImportCsv(spaceId: string, typeKey: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (file: File) =>
      sendCsv<CsvImportResult>(
        `/api/spaces/${spaceId}/types/${typeKey}/import?dry_run=false`,
        file,
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.space(spaceId) }),
    onError: (error) => {
      if (error instanceof ApiError && error.status >= 500) {
        void client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
      }
    },
  });
}

/**
 * The four staged requests of a column promotion. The plan is a read; every
 * write invalidates the space, so views, records and the type refetch through
 * the same keys every other write uses.
 */
export function usePromoteColumn(spaceId: string, typeKey: string) {
  const client = useQueryClient();
  const plan = useMutation({
    mutationFn: (input: PromoteRequest) =>
      request<PromotePlan>(`/api/spaces/${spaceId}/types/${typeKey}/promote`, {
        method: "POST",
        body: input,
      }),
  });
  const invalidate = () =>
    client.invalidateQueries({ queryKey: queryKeys.space(spaceId) });
  const targets = useMutation({
    mutationFn: (input: PromoteRequest) =>
      request<PromoteTargetsResult>(`/api/spaces/${spaceId}/types/${typeKey}/promote`, {
        method: "POST",
        body: input,
      }),
    onSuccess: invalidate,
  });
  const links = useMutation({
    mutationFn: (input: PromoteRequest) =>
      request<PromoteLinksResult>(`/api/spaces/${spaceId}/types/${typeKey}/promote`, {
        method: "POST",
        body: input,
      }),
    onSuccess: invalidate,
  });
  const finish = useMutation({
    mutationFn: (input: PromoteRequest) =>
      request<PromoteFinishResult>(`/api/spaces/${spaceId}/types/${typeKey}/promote`, {
        method: "POST",
        body: input,
      }),
    onSuccess: invalidate,
  });
  return { plan, targets, links, finish };
}

/** Export is a download, so its button owns pending state, not a query cache. */
export function useExportCsv(spaceId: string, typeKey: string) {
  return useMutation<void, Error, boolean | undefined>({
    mutationFn: (template = false) =>
      downloadFile(
        `/api/spaces/${spaceId}/types/${typeKey}/export${template ? "?template=true" : ""}`,
        `thing-${typeKey}-${new Date().toISOString().slice(0, 10)}.csv`,
      ),
  });
}
