import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { PropertyDef, TypeDef, ViewDef } from "@/api/types";
import { ViewSettings } from "@/components/views/view-settings";
import { jsonResponse, renderWithProviders, requestUrl, stubFetch } from "@/test/harness";

const table: ViewDef = {
  key: "all",
  name: "All",
  kind: "table",
  sorts: [],
  filter: { op: "and", conditions: [] },
  columns: ["title", "amount"],
};

function plant(view: ViewDef = table): TypeDef {
  return {
    key: "plant",
    name: "Plant",
    name_plural: "Plants",
    description: "",
    schedule: false,
    properties: [],
    views: [view],
    default_view: "all",
  };
}

/** The settings over one view, with the PATCH body the switch wrote. */
function renderSettings(
  view: ViewDef = table,
  fields: PropertyDef[] = [{ key: "amount", name: "Amount", format: "number" }],
  onAddProperty: () => void = () => undefined,
) {
  let body: Record<string, unknown> | null = null;
  stubFetch((input, init) => {
    const url = requestUrl(input);
    if ((init?.method ?? "GET") === "PATCH") {
      body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return jsonResponse(
        plant({
          ...view,
          footer: body?.footer === false ? false : undefined,
          footer_hidden: Array.isArray(body?.footer_hidden)
            ? (body.footer_hidden as string[])
            : undefined,
        }),
      );
    }
    throw new Error(`unstubbed ${url}`);
  });
  renderWithProviders(
    <ViewSettings
      spaceId="s1"
      type={plant(view)}
      view={view}
      properties={fields}
      today="2026-12-01"
      onAddProperty={onAddProperty}
      onClose={() => undefined}
      onDeleted={() => undefined}
    />,
  );
  return () => body;
}

describe("ViewSettings summaries", () => {
  it("turns the band off from the summary band switch", async () => {
    const body = renderSettings();
    const summary = screen.getByRole("checkbox", { name: /Summary band/ });

    expect(summary).toBeChecked();
    fireEvent.click(summary);

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ footer: false });
  });

  it("turns the band back on with a null that restores the default", async () => {
    const hidden = { ...table, footer: false };
    const body = renderSettings(hidden);
    const summary = screen.getByRole("checkbox", { name: /Summary band/ });

    expect(summary).not.toBeChecked();
    fireEvent.click(summary);

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ footer: null });
  });
});

describe("ViewSettings name", () => {
  it("renames with the button beside the field", async () => {
    const body = renderSettings();
    const button = screen.getByRole("button", { name: "Rename" });
    expect(button).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Everything" } });
    expect(button).toBeEnabled();
    fireEvent.click(button);

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ name: "Everything" });
  });
});

describe("ViewSettings summary band", () => {
  it("hides the per-column summaries while the band is off", () => {
    renderSettings({ ...table, footer: false });

    expect(screen.getByRole("checkbox", { name: /Summary band/ })).not.toBeChecked();
    expect(
      screen.queryByRole("button", { name: /^Summary for Amount/ }),
    ).not.toBeInTheDocument();
  });
});

describe("ViewSettings summarised columns", () => {
  it("turns one column's summary off from its row", async () => {
    const body = renderSettings();

    fireEvent.click(screen.getByRole("button", { name: /^Summary for Amount/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Off" }));

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ footer_hidden: ["amount"] });
  });

  it("turns a hidden summary back on", async () => {
    const body = renderSettings({ ...table, footer_hidden: ["amount"] });
    const amount = screen.getByRole("button", {
      name: "Summary for Amount: Off",
    });

    fireEvent.click(amount);
    fireEvent.click(screen.getByRole("menuitem", { name: "Sum and average" }));

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ footer_hidden: [], footer_summary: {} });
  });
});

describe("ViewSettings fixed summaries", () => {
  it("names the title's row count as its one measure", () => {
    renderSettings();
    const title = screen.getByRole("button", {
      name: "Summary for Title: Row count",
    });

    expect(title).toHaveTextContent("Row count");
    fireEvent.click(title);
    expect(screen.getByRole("menuitem", { name: "Row count" })).toBeInTheDocument();
  });
});

describe("ViewSettings columns", () => {
  it("hides a column from the general panel", async () => {
    const body = renderSettings();

    fireEvent.click(screen.getByRole("button", { name: "Hide Amount" }));

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ columns: ["title"], widths: {} });
  });

  it("shows a hidden column again", async () => {
    const body = renderSettings(table, [
      { key: "amount", name: "Amount", format: "number" },
      { key: "extra", name: "Extra", format: "text" },
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Show Extra" }));

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({
      columns: ["title", "amount", "extra"],
      widths: {},
    });
  });

  it("opens the add-property dialog from the columns list", () => {
    const added = vi.fn();
    renderSettings(table, undefined, added);

    fireEvent.click(screen.getByRole("button", { name: /New property/ }));

    expect(added).toHaveBeenCalledOnce();
  });
});

describe("ViewSettings summary measures", () => {
  it("writes the measure chosen for one column", async () => {
    const body = renderSettings();
    const measure = screen.getByRole("button", {
      name: "Summary for Amount: Sum and average",
    });

    fireEvent.click(measure);
    fireEvent.click(screen.getByRole("menuitem", { name: "Highest" }));

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ footer_summary: { amount: "highest" } });
  });

  it("clears the choice back to the format's default", async () => {
    const body = renderSettings({ ...table, footer_summary: { amount: "highest" } });
    const measure = screen.getByRole("button", {
      name: "Summary for Amount: Highest",
    });

    fireEvent.click(measure);
    fireEvent.click(screen.getByRole("menuitem", { name: "Sum and average" }));

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ footer_summary: {} });
  });
});

const pivot: ViewDef = {
  key: "rooms",
  name: "Rooms",
  kind: "pivot",
  sorts: [],
  filter: { op: "and", conditions: [] },
  columns: [],
  row_property: "room",
};

const grid: PropertyDef[] = [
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
  { key: "height", name: "Height", format: "number" },
];

/** Choose one option of a Base UI select, named by its field label. */
async function choose(label: string, option: string) {
  fireEvent.click(screen.getByRole("combobox", { name: label }));
  await screen.findByRole("listbox");
  const row = screen.getByRole("option", { name: option });
  fireEvent.pointerDown(row);
  fireEvent.pointerUp(row);
  fireEvent.click(row);
}

describe("ViewSettings pivot grid", () => {
  it("writes the row property the Rows select names", async () => {
    const body = renderSettings(pivot, grid);

    await choose("Rows", "Status");

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ row_property: "status" });
  });

  it("clears the column property with a null", async () => {
    const body = renderSettings({ ...pivot, column_property: "status" }, grid);

    await choose("Columns", "No columns (one column)");

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ column_property: null });
  });

  it("writes a measure at the summary its format offers first", async () => {
    const body = renderSettings(pivot, grid);

    await choose("Measure", "Height");

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ metric: { kind: "sum", property: "height" } });
  });

  it("changes the summary the measure prints", async () => {
    const body = renderSettings(
      { ...pivot, metric: { kind: "sum", property: "height" } },
      grid,
    );

    await choose("Summary", "Highest");

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ metric: { kind: "highest", property: "height" } });
  });

  it("restores the record count by clearing the measure", async () => {
    const body = renderSettings(
      { ...pivot, metric: { kind: "sum", property: "height" } },
      grid,
    );

    await choose("Measure", "Record count");

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ metric: null });
  });

  it("names a row property that no longer exists", () => {
    renderSettings({ ...pivot, row_property: "gone" }, grid);

    expect(screen.getByText(/no longer exists/)).toBeInTheDocument();
  });
});

describe("ViewSettings branches", () => {
  const tree: ViewDef = {
    key: "family",
    name: "Family",
    kind: "tree",
    sorts: [],
    filter: { op: "and", conditions: [] },
    columns: ["title"],
    parent_property: "parent",
  };
  const forest: PropertyDef[] = [
    { key: "parent", name: "Parent", format: "relation", target_type: "plant" },
    { key: "stock", name: "Stock", format: "relation", target_type: "plant" },
    { key: "friend", name: "Friend", format: "relation", target_type: "task" },
    { key: "grove", name: "Grove", format: "relation", target_type: "plant", multi: true },
  ];

  it("writes the parent relation the select names", async () => {
    const body = renderSettings(tree, forest);

    await choose("Parent relation", "Stock");

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ parent_property: "stock" });
  });

  it("offers only single relations to this same type", async () => {
    renderSettings(tree, forest);

    fireEvent.click(screen.getByRole("combobox", { name: "Parent relation" }));
    const list = await screen.findByRole("listbox");
    expect(within(list).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Parent",
      "Stock",
    ]);
  });

  it("names a parent relation this type no longer carries", () => {
    renderSettings({ ...tree, parent_property: "gone" }, forest);

    expect(
      screen.getByText(/no longer names a single relation to this type/),
    ).toBeInTheDocument();
  });
});

describe("ViewSettings timeline dates", () => {
  const timeline: ViewDef = {
    key: "season",
    name: "Season",
    kind: "timeline",
    sorts: [],
    filter: { op: "and", conditions: [] },
    columns: [],
    date_property: "planted_on",
  };
  const calendar: PropertyDef[] = [
    { key: "planted_on", name: "Planted", format: "date" },
    { key: "harvested_on", name: "Harvested", format: "date" },
    {
      key: "room",
      name: "Room",
      format: "select",
      options: [{ key: "study", name: "Study", color: "#cccccc" }],
    },
  ];

  it("writes the date property the select names", async () => {
    const body = renderSettings(timeline, calendar);

    await choose("Date property", "Harvested");

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ date_property: "harvested_on" });
  });

  it("offers no empty choice for the date a bar starts on", async () => {
    renderSettings(timeline, calendar);

    fireEvent.click(screen.getByRole("combobox", { name: "Date property" }));
    const list = await screen.findByRole("listbox");
    expect(within(list).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Planted",
      "Harvested",
    ]);
  });

  it("clears the end date with a null", async () => {
    const body = renderSettings(
      { ...timeline, end_date_property: "harvested_on" },
      calendar,
    );

    await choose("End date property", "No end date (one day)");

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ end_date_property: null });
  });

  it("writes the lanes and clears them", async () => {
    const body = renderSettings(timeline, calendar);

    await choose("Lanes", "Room");

    await waitFor(() => expect(body()).not.toBeNull());
    expect(body()).toEqual({ group_by: "room" });
  });

  it("names a date property that no longer exists", () => {
    renderSettings({ ...timeline, date_property: "gone" }, calendar);

    expect(screen.getByText(/no longer exists/)).toBeInTheDocument();
  });
});
