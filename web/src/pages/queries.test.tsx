import { fireEvent, screen, waitFor } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";

import type { QueryDef } from "@/api/types";
import { QueriesPage } from "@/pages/queries";
import { jsonResponse, renderWithProviders, requestUrl, stubFetch } from "@/test/harness";

const space = {
  id: "s1",
  name: "Garden",
  icon: null,
  accent: null,
  timezone: "UTC",
  created_at: "2026-10-01T12:00:00Z",
  role: "owner",
  members: [],
  type_count: 2,
};

const types = [
  {
    key: "plant",
    name: "Plant",
    name_plural: "Plants",
    description: "",
    schedule: false,
    property_count: 1,
    object_count: 1,
  },
  {
    key: "chore",
    name: "Chore",
    name_plural: "Chores",
    description: "",
    schedule: false,
    property_count: 1,
    object_count: 1,
  },
];

const properties = [{ key: "room", name: "Room", format: "text" }];

function typeDetail(key: "plant" | "chore") {
  const name = key === "plant" ? "Plant" : "Chore";
  return {
    key,
    name,
    name_plural: `${name}s`,
    icon: null,
    description: "",
    schedule: false,
    properties: [{ key: "room", required: false, featured: true }],
    views: [],
    default_view: "table",
  };
}

const openWork: QueryDef = {
  key: "open_work",
  name: "Open work",
  types: ["plant", "chore"],
  filter: { op: "and", conditions: [{ property: "room", condition: "equal", value: "study" }] },
  sorts: [],
};

const rows = {
  plant: {
    id: "o1",
    type: "plant",
    title: "Monstera",
    rev: 1,
    updated_at: "2026-11-05T12:00:00Z",
    values: {},
    missing_relations: [],
  },
  chore: {
    id: "o2",
    type: "chore",
    title: "Repot the fig",
    rev: 1,
    updated_at: "2026-11-04T12:00:00Z",
    values: {},
    missing_relations: [],
  },
};

function results(key: string) {
  return {
    query: key === openWork.key ? openWork : { ...openWork, key, name: key },
    total: 2,
    offset: 0,
    limit: 100,
    has_more: false,
    objects: [rows.plant, rows.chore],
  };
}

interface StubOptions {
  role?: "owner" | "viewer";
  queries?: QueryDef[];
}

/** The real reads and writes, with a mutable saved-query list behind them. */
function stubQueries({ role = "owner", queries = [openWork] }: StubOptions = {}) {
  const saved: QueryDef[] = queries.map((query) => ({ ...query }));
  const posts: unknown[] = [];
  const patches: unknown[] = [];
  const deletes: string[] = [];

  stubFetch((input, init) => {
    const url = requestUrl(input);
    const method = init?.method ?? "GET";
    if (url.endsWith("/api/spaces/s1") && method === "GET") {
      return jsonResponse({ ...space, role });
    }
    if (url.endsWith("/api/spaces/s1/types")) {
      return jsonResponse(types);
    }
    if (url.endsWith("/api/spaces/s1/properties")) {
      return jsonResponse(properties);
    }
    if (url.endsWith("/api/spaces/s1/types/plant")) {
      return jsonResponse(typeDetail("plant"));
    }
    if (url.endsWith("/api/spaces/s1/types/chore")) {
      return jsonResponse(typeDetail("chore"));
    }
    if (url.endsWith("/api/spaces/s1/queries") && method === "GET") {
      return jsonResponse(saved);
    }
    if (url.endsWith("/api/spaces/s1/queries") && method === "POST") {
      const body = JSON.parse(String(init?.body)) as {
        name: string;
        types: string[];
        filter: QueryDef["filter"];
        sorts: QueryDef["sorts"];
      };
      posts.push(body);
      const created: QueryDef = {
        key: "garden_scan",
        name: body.name,
        types: body.types,
        filter: body.filter,
        sorts: body.sorts,
      };
      saved.push(created);
      return jsonResponse(created, 201);
    }
    const patch = url.match(/\/api\/spaces\/s1\/queries\/([^/?]+)$/);
    if (patch && method === "PATCH") {
      const key = patch[1] ?? "";
      const body = JSON.parse(String(init?.body)) as Partial<QueryDef>;
      patches.push(body);
      const next = { ...saved.find((query) => query.key === key), ...body, key } as QueryDef;
      saved.splice(
        saved.findIndex((query) => query.key === key),
        1,
        next,
      );
      return jsonResponse(next);
    }
    if (patch && method === "DELETE") {
      deletes.push(patch[1] ?? "");
      saved.splice(
        saved.findIndex((query) => query.key === patch[1]),
        1,
      );
      return new Response(null, { status: 204 });
    }
    const read = url.match(/\/api\/spaces\/s1\/queries\/([^/?]+)\/results/);
    if (read) {
      return jsonResponse(results(read[1] ?? ""));
    }
    throw new Error(`unstubbed ${method} ${url}`);
  });

  return { posts, patches, deletes };
}

function renderQueries(route = "/s/s1/queries") {
  return renderWithProviders(
    <Routes>
      <Route path="/s/:spaceId/queries" element={<QueriesPage />} />
      <Route path="/s/:spaceId/queries/:queryKey" element={<QueriesPage />} />
    </Routes>,
    { route },
  );
}

describe("QueriesPage", () => {
  it("lists a saved query, opens it and runs it across two types", async () => {
    stubQueries();
    renderQueries();

    const link = await screen.findByRole("link", { name: "Open work" });
    expect(screen.getByRole("link", { name: "Plant" })).toHaveAttribute(
      "href",
      "/s/s1/t/plant",
    );
    expect(screen.getByRole("link", { name: "Chore" })).toHaveAttribute(
      "href",
      "/s/s1/t/chore",
    );

    fireEvent.click(link);

    expect(await screen.findByText("Monstera")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Open work" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Plant" })).toHaveAttribute(
      "href",
      "/s/s1/t/plant",
    );
  });

  it("creates a query over two checked types and opens its results", async () => {
    const { posts } = stubQueries();
    renderQueries();

    fireEvent.click(await screen.findByRole("button", { name: "New query" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Garden scan" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Plant" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Chore" }));
    fireEvent.click(screen.getByRole("button", { name: "Create query" }));

    await waitFor(() => {
      expect(posts).toHaveLength(1);
    });
    expect(posts[0]).toMatchObject({
      name: "Garden scan",
      types: ["plant", "chore"],
      filter: { op: "and", conditions: [] },
    });
    expect(await screen.findByRole("heading", { name: "Garden scan" })).toBeInTheDocument();
    expect(await screen.findByText("Monstera")).toBeInTheDocument();
  });

  it("edits a saved query and keeps its types", async () => {
    const { patches } = stubQueries();
    renderQueries("/s/s1/queries/open_work");

    fireEvent.click(await screen.findByRole("button", { name: "Edit query" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Garden work" } });
    fireEvent.click(screen.getByRole("button", { name: "Save query" }));

    await waitFor(() => {
      expect(patches).toHaveLength(1);
    });
    expect(patches[0]).toMatchObject({
      name: "Garden work",
      types: ["plant", "chore"],
    });
    expect(
      await screen.findByRole("heading", { name: "Garden work" }),
    ).toBeInTheDocument();
  });

  it("offers no editor writes to a viewer", async () => {
    stubQueries({ role: "viewer" });
    renderQueries();

    expect(await screen.findByRole("link", { name: "Open work" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New query" })).toBeNull();
  });
});
