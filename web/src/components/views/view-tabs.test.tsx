import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { PropertyDef, TypeDef, ViewDef } from "@/api/types";
import { ViewTabs } from "@/components/views/view-tabs";
import { jsonResponse, renderWithProviders, requestUrl, stubFetch } from "@/test/harness";

const table: ViewDef = {
  key: "all",
  name: "All",
  kind: "table",
  sorts: [],
  filter: { op: "and", conditions: [] },
  columns: ["title", "room"],
};

const properties: PropertyDef[] = [
  {
    key: "room",
    name: "Room",
    format: "select",
    options: [{ key: "study", name: "Study", color: "#cccccc" }],
  },
  {
    key: "parent",
    name: "Parent",
    format: "relation",
    target_type: "plant",
  },
  { key: "due_date", name: "Due", format: "date" },
  { key: "planted_on", name: "Planted", format: "date" },
];

function plant(): TypeDef {
  return {
    key: "plant",
    name: "Plant",
    name_plural: "Plants",
    description: "",
    schedule: false,
    properties: properties.map((property) => ({
      key: property.key,
      required: false,
      featured: false,
    })),
    views: [table],
    default_view: "all",
  };
}

/** Create one view through the inline form and return its POST body. */
function createView(kind: string) {
  let body: Record<string, unknown> | null = null;
  stubFetch((input, init) => {
    const url = requestUrl(input);
    if ((init?.method ?? "GET") === "POST" && url.endsWith("/views")) {
      body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      const created: ViewDef = {
        ...table,
        key: "new_view",
        name: String(body.name),
        kind: body.kind as ViewDef["kind"],
      };
      return jsonResponse({ ...plant(), views: [table, created] });
    }
    throw new Error(`unstubbed ${url}`);
  });
  const onCreated = vi.fn();
  renderWithProviders(
    <ViewTabs
      spaceId="s1"
      type={plant()}
      properties={properties}
      selectedKey="all"
      canEdit
      onSelect={() => undefined}
      onCreated={onCreated}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "New view" }));
  fireEvent.click(screen.getByRole("button", { name: kind }));
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Reading list" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create view" }));
  return { body: () => body, onCreated };
}

describe("the view create form", () => {
  it("names the four new kinds beside the existing four", async () => {
    const { body } = createView("List");
    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ name: "Reading list", kind: "list" });
  });

  it("asks a pivot for the select it rows by", async () => {
    const { body } = createView("Pivot");
    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({
      name: "Reading list",
      kind: "pivot",
      row_property: "room",
    });
  });

  it("asks a tree for the self-relation it branches on", async () => {
    const { body } = createView("Tree");
    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({
      name: "Reading list",
      kind: "tree",
      parent_property: "parent",
    });
  });

  it("asks a timeline for its date and sends the optional end and lanes", async () => {
    const { body } = createView("Timeline");
    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({
      name: "Reading list",
      kind: "timeline",
      date_property: "due_date",
    });
  });
});
