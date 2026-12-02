import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ObjectSummary, PropertyDef, ViewDef } from "@/api/types";
import { PivotView } from "@/components/views/pivot-view";
import { renderWithProviders } from "@/test/harness";

const properties: PropertyDef[] = [
  {
    key: "room",
    name: "Room",
    format: "select",
    options: [
      { key: "study", name: "Study", color: "#cccccc" },
      { key: "kitchen", name: "Kitchen", color: "#dddddd" },
    ],
  },
  {
    key: "status",
    name: "Status",
    format: "select",
    options: [
      { key: "happy", name: "Happy", color: "#aaaaaa" },
      { key: "thirsty", name: "Thirsty", color: "#bbbbbb" },
    ],
  },
  { key: "height", name: "Height", format: "number" },
];

/** The five records every case reads: two rooms, two states and one unset each. */
const rows: ObjectSummary[] = [
  {
    id: "0190b6d0-0000-7000-8000-000000000001",
    type: "plant",
    title: "Monstera",
    rev: 1,
    updated_at: "2026-11-11T00:00:00Z",
    values: {
      room: { value: "study", label: "Study" },
      status: { value: "happy", label: "Happy" },
      height: { value: 2, label: "2" },
    },
    missing_relations: [],
  },
  {
    id: "0190b6d0-0000-7000-8000-000000000002",
    type: "plant",
    title: "Fern",
    rev: 1,
    updated_at: "2026-11-10T00:00:00Z",
    values: {
      room: { value: "study", label: "Study" },
      status: { value: "thirsty", label: "Thirsty" },
      height: { value: 3, label: "3" },
    },
    missing_relations: [],
  },
  {
    id: "0190b6d0-0000-7000-8000-000000000003",
    type: "plant",
    title: "Pothos",
    rev: 1,
    updated_at: "2026-11-09T00:00:00Z",
    values: {
      room: { value: "kitchen", label: "Kitchen" },
      status: { value: "happy", label: "Happy" },
      height: { value: 4, label: "4" },
    },
    missing_relations: [],
  },
  {
    id: "0190b6d0-0000-7000-8000-000000000004",
    type: "plant",
    title: "Moss",
    rev: 1,
    updated_at: "2026-11-08T00:00:00Z",
    values: {
      room: { value: "kitchen", label: "Kitchen" },
      height: { value: 1, label: "1" },
    },
    missing_relations: [],
  },
  {
    id: "0190b6d0-0000-7000-8000-000000000005",
    type: "plant",
    title: "Ivy",
    rev: 1,
    updated_at: "2026-11-07T00:00:00Z",
    values: {
      status: { value: "happy", label: "Happy" },
      height: { value: 5, label: "5" },
    },
    missing_relations: [],
  },
];

const view: ViewDef = {
  key: "rooms",
  name: "Rooms",
  kind: "pivot",
  sorts: [],
  filter: { op: "and", conditions: [] },
  columns: [],
  row_property: "room",
  column_property: "status",
};

function render(panel: ViewDef = view) {
  renderWithProviders(
    <PivotView
      timeZone="UTC"
      view={panel}
      rows={rows}
      properties={properties}
      canEdit
      onOpenSettings={() => undefined}
    />,
  );
}

/** One labelled row's cell text, in column order. */
function cells(rowheader: HTMLElement): (string | null)[] {
  const row = rowheader.closest("tr");
  if (!row) {
    throw new Error("a row header without its row");
  }
  return within(row)
    .getAllByRole("cell")
    .map((cell) => cell.textContent);
}

describe("a pivot view", () => {
  it("counts the records at each crossing in option order, with a No value lane", () => {
    render();

    expect(
      screen.getAllByRole("columnheader").map((header) => header.textContent),
    ).toEqual(["Room", "Happy", "Thirsty", "No value", "Total"]);
    expect(cells(screen.getByRole("rowheader", { name: "Study" }))).toEqual([
      "1 row",
      "1 row",
      "0 rows",
      "2 rows",
    ]);
    expect(cells(screen.getByRole("rowheader", { name: "Kitchen" }))).toEqual([
      "1 row",
      "0 rows",
      "1 row",
      "2 rows",
    ]);
    expect(cells(screen.getByRole("rowheader", { name: "No value" }))).toEqual([
      "1 row",
      "0 rows",
      "0 rows",
      "1 row",
    ]);
    expect(cells(screen.getByRole("rowheader", { name: "Total" }))).toEqual([
      "3 rows",
      "1 row",
      "1 row",
      "5 rows",
    ]);
  });

  it("prints the saved measure in every cell and its totals", () => {
    render({ ...view, metric: { kind: "sum", property: "height" } });

    expect(cells(screen.getByRole("rowheader", { name: "Study" }))).toEqual([
      "Σ 2",
      "Σ 3",
      "—",
      "Σ 5",
    ]);
    expect(cells(screen.getByRole("rowheader", { name: "Kitchen" }))).toEqual([
      "Σ 4",
      "—",
      "Σ 1",
      "Σ 5",
    ]);
    expect(cells(screen.getByRole("rowheader", { name: "No value" }))).toEqual([
      "Σ 5",
      "—",
      "—",
      "Σ 5",
    ]);
    expect(cells(screen.getByRole("rowheader", { name: "Total" }))).toEqual([
      "Σ 11",
      "Σ 3",
      "Σ 1",
      "Σ 15",
    ]);
  });

  it("draws every cell as read-only text", () => {
    render({ ...view, metric: { kind: "sum", property: "height" } });

    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(screen.queryAllByRole("combobox")).toHaveLength(0);
  });

  it("reads as one column when no column property is saved", () => {
    render({ ...view, column_property: undefined });

    expect(
      screen.getAllByRole("columnheader").map((header) => header.textContent),
    ).toEqual(["Room", "All records", "Total"]);
    expect(cells(screen.getByRole("rowheader", { name: "Study" }))).toEqual([
      "2 rows",
      "2 rows",
    ]);
  });

  it("names a column property that no longer exists and keeps the grid", () => {
    render({ ...view, column_property: "mood" });

    expect(screen.getByText(/mood no longer exists/)).toBeInTheDocument();
    expect(
      screen.getAllByRole("columnheader").map((header) => header.textContent),
    ).toEqual(["Room", "All records", "Total"]);
  });

  it("asks for a select when the row property cannot pivot", () => {
    const onOpenSettings = vi.fn();
    renderWithProviders(
      <PivotView
        timeZone="UTC"
        view={{ ...view, row_property: undefined }}
        rows={rows}
        properties={properties}
        canEdit
        onOpenSettings={onOpenSettings}
      />,
    );

    expect(
      screen.getByText("This pivot needs a select property to row the grid by."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open view settings" }));
    expect(onOpenSettings).toHaveBeenCalledOnce();
  });
});
