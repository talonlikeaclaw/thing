import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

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

const denseProperties: PropertyDef[] = [
  ...properties,
  { key: "price", name: "Price", format: "number" },
  { key: "tags", name: "Tags", format: "multi_select", options: [] },
  { key: "height", name: "Height", format: "number" },
  { key: "nursery", name: "Nursery", format: "text" },
];

const denseView: ViewDef = {
  ...view,
  columns: ["title", "watered", "price", "tags", "height", "nursery"],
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

function viewportWidth(...matches: string[]) {
  return vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: matches.includes(query),
        media: query,
        onchange: null,
        addListener: () => undefined,
        removeListener: () => undefined,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("a list view", () => {
  it("groups its records by the saved select and keeps option order", () => {
    renderWithProviders(
      <ListView spaceId="s1" view={view} rows={rows} properties={properties} />,
    );

    expect(
      screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(["Study", "Kitchen", "No value"]);
    expect(screen.getByText("Monstera")).toBeInTheDocument();
    expect(screen.getByText("Fern")).toBeInTheDocument();
    expect(screen.getByText("Moss")).toBeInTheDocument();
  });

  it("prints the inline columns beside the title", () => {
    renderWithProviders(
      <ListView spaceId="s1" view={view} rows={rows} properties={properties} />,
    );

    const row = screen.getByText("Monstera").closest("li");
    expect(row).not.toBeNull();
    expect(row).toHaveTextContent("Watered");
    expect(row).not.toHaveTextContent("Room");
  });

  it("folds columns beyond the fourth behind one control", () => {
    renderWithProviders(
      <ListView
        spaceId="s1"
        view={denseView}
        rows={rows}
        properties={denseProperties}
      />,
    );

    expect(screen.getAllByText("Height").length).toBeGreaterThan(0);
    expect(screen.queryByText("Nursery")).not.toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Show 1 more field" }),
    ).toHaveLength(rows.length);

    fireEvent.click(
      screen.getAllByRole("button", { name: "Show 1 more field" })[0]!,
    );
    expect(screen.getByText("Nursery")).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Show fewer fields" })[0],
    ).toHaveAttribute("aria-expanded", "true");
  });

  it("keeps two facts on a phone", () => {
    viewportWidth("(max-width: 639px)", "(max-width: 47.999rem)");
    renderWithProviders(
      <ListView
        spaceId="s1"
        view={denseView}
        rows={rows}
        properties={denseProperties}
      />,
    );

    expect(
      screen.getAllByRole("button", { name: "Show 3 more fields" }),
    ).toHaveLength(rows.length);
    expect(screen.queryByText("Height")).not.toBeInTheDocument();
  });

  it("keeps two facts below the four-fact measure", () => {
    viewportWidth("(max-width: 47.999rem)");
    renderWithProviders(
      <ListView
        spaceId="s1"
        view={denseView}
        rows={rows}
        properties={denseProperties}
      />,
    );

    expect(
      screen.getAllByRole("button", { name: "Show 3 more fields" }),
    ).toHaveLength(rows.length);
    expect(screen.queryByText("Tags")).not.toBeInTheDocument();
  });

  it("keeps the row actions when the view saves no facts", () => {
    renderWithProviders(
      <ListView
        spaceId="s1"
        view={{ ...denseView, columns: ["title"], group_by: undefined }}
        rows={rows}
        properties={denseProperties}
        canEdit
      />,
    );

    expect(
      screen.getByRole("button", { name: "Actions for Monstera" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /more fields/ })).not.toBeInTheDocument();
  });

  it("marks a completed scheduled row as done", () => {
    renderWithProviders(
      <ListView
        spaceId="s1"
        view={view}
        rows={[
          { ...rows[0]!, schedule: { status: "done" } },
          ...rows.slice(1),
        ]}
        properties={properties}
      />,
    );

    expect(screen.getByText("Done")).toHaveClass("text-muted");
  });

  it("uses the saved row height and the first matching rule's tone", () => {
    renderWithProviders(
      <ListView spaceId="s1" view={view} rows={rows} properties={properties} />,
    );

    const study = screen.getByText("Monstera").closest("a");
    const kitchen = screen.getByText("Fern").closest("a");
    expect(study).toHaveAttribute("data-tone", "danger");
    expect(study?.closest("li")?.firstElementChild).toHaveClass("py-2.5");
    expect(kitchen).not.toHaveAttribute("data-tone");
    expect(kitchen?.closest("li")?.firstElementChild).toHaveClass("py-2.5");
  });

  it("shows the due phrase and offers row actions to an editor", () => {
    const scheduledRows: ObjectSummary[] = [
      { ...rows[0]!, schedule: { status: "overdue", days_until_due: -8 } },
      ...rows.slice(1),
    ];
    const complete = vi.fn();
    renderWithProviders(
      <ListView
        spaceId="s1"
        view={view}
        rows={scheduledRows}
        properties={properties}
        canEdit
        onComplete={complete}
      />,
    );

    expect(screen.getByText("Overdue 8d")).toHaveClass("text-danger");
    fireEvent.click(screen.getByRole("button", { name: "Complete Monstera" }));
    expect(complete).toHaveBeenCalledWith(scheduledRows[0]);
    expect(
      screen.getByRole("button", { name: "Actions for Monstera" }),
    ).toBeInTheDocument();
  });
});
