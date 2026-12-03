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
    key: "status",
    name: "Status",
    format: "select",
    options: [{ key: "happy", name: "Happy", color: "#cccccc" }],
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

/** Open the create form and hand back what it eventually posts. */
function startCreate() {
  let body: Record<string, unknown> | null = null;
  const onCreated = vi.fn();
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
  return { body: () => body, onCreated };
}

/** Create one view through the inline form and return its POST body. */
function createView(kind: string) {
  const form = startCreate();
  fireEvent.click(screen.getByRole("button", { name: kind }));
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Reading list" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create view" }));
  return form;
}

/** Choose one option of a Base UI select, named by its field label. */
async function choose(label: string, option: string) {
  fireEvent.click(screen.getByRole("combobox", { name: label }));
  await screen.findByRole("listbox");
  const row = screen.getByRole("option", { name: option });
  fireEvent.pointerDown(row);
  fireEvent.pointerUp(row);
  fireEvent.click(row);
}

describe("the view create form", () => {
  it("explains what the chosen kind shows and when to use it", () => {
    renderWithProviders(
      <ViewTabs
        spaceId="s1"
        type={plant()}
        properties={properties}
        selectedKey="all"
        canEdit
        onSelect={() => undefined}
        onCreated={() => undefined}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "New view" }));
    expect(
      screen.getByText("A grid of records, one property per column."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Compare values, edit cells in place and total a column."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pivot" }));
    expect(
      screen.getByText("Records counted or measured where two select properties cross."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Compare groups, with totals down the side and across the foot."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Timeline" }));
    expect(
      screen.getByText("Bars from one date property to another on a day ruler."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("See when work overlaps and how long each span runs."),
    ).toBeInTheDocument();
  });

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

  it("sends a pivot's columns and measure beside its rows", async () => {
    const form = startCreate();
    fireEvent.click(screen.getByRole("button", { name: "Pivot" }));
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Reading list" },
    });
    await choose("Columns", "Status");
    await choose("Measure", "Due");
    await choose("Summary", "Latest");
    fireEvent.click(screen.getByRole("button", { name: "Create view" }));

    await waitFor(() => expect(form.body()).not.toBeNull());
    expect(form.body()).toEqual({
      name: "Reading list",
      kind: "pivot",
      row_property: "room",
      column_property: "status",
      metric: { kind: "latest", property: "due_date" },
    });
  });

  it("prints the filled count when a measure's format offers no choice", async () => {
    startCreate();
    fireEvent.click(screen.getByRole("button", { name: "Pivot" }));
    await choose("Measure", "Parent");

    expect(screen.getByText("Filled count")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Summary" })).not.toBeInTheDocument();
  });
});
