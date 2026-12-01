import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ObjectSummary, PropertyDef, ViewDef } from "@/api/types";
import { ListView } from "@/components/views/list-view";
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
  { key: "watered", name: "Watered", format: "date" },
];

const view: ViewDef = {
  key: "list",
  name: "List",
  kind: "list",
  sorts: [],
  filter: { op: "and", conditions: [] },
  columns: ["title", "watered"],
  group_by: "room",
  row_height: "relaxed",
  rules: [
    {
      when: {
        op: "and",
        conditions: [{ property: "room", condition: "equal", value: "study" }],
      },
      tone: "danger",
    },
  ],
};

const rows: ObjectSummary[] = [
  {
    id: "0190b6d0-0000-7000-8000-000000000001",
    type: "plant",
    title: "Monstera",
    rev: 1,
    updated_at: "2026-11-11T00:00:00Z",
    values: {
      room: { value: "study", label: "Study" },
      watered: { value: "2026-11-10", label: "2026-11-10" },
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
      room: { value: "kitchen", label: "Kitchen" },
      watered: { value: "2026-11-09", label: "2026-11-09" },
    },
    missing_relations: [],
  },
  {
    id: "0190b6d0-0000-7000-8000-000000000003",
    type: "plant",
    title: "Moss",
    rev: 1,
    updated_at: "2026-11-09T00:00:00Z",
    values: { watered: { value: "2026-11-08", label: "2026-11-08" } },
    missing_relations: [],
  },
];

describe("a list view", () => {
  it("groups its records by the saved select and keeps option order", () => {
    renderWithProviders(
      <ListView spaceId="s1" view={view} rows={rows} properties={properties} />,
    );

    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["Study", "Kitchen", "No value"]);
    expect(screen.getByText("Monstera")).toBeInTheDocument();
    expect(screen.getByText("Fern")).toBeInTheDocument();
    expect(screen.getByText("Moss")).toBeInTheDocument();
  });

  it("prints the inline columns beside the title", () => {
    renderWithProviders(
      <ListView spaceId="s1" view={view} rows={rows} properties={properties} />,
    );

    const link = screen.getByText("Monstera").closest("a");
    expect(link).not.toBeNull();
    expect(link).toHaveTextContent("Watered");
    expect(link).not.toHaveTextContent("Room");
  });

  it("uses the saved row height and the first matching rule's tone", () => {
    renderWithProviders(
      <ListView spaceId="s1" view={view} rows={rows} properties={properties} />,
    );

    const study = screen.getByText("Monstera").closest("a");
    const kitchen = screen.getByText("Fern").closest("a");
    expect(study).toHaveAttribute("data-tone", "danger");
    expect(study).toHaveClass("py-2.5");
    expect(kitchen).not.toHaveAttribute("data-tone");
    expect(kitchen).toHaveClass("py-2.5");
  });
});
