import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ObjectSummary, PropertyDef, ViewDef } from "@/api/types";
import { TimelineView } from "@/components/views/timeline-view";
import { formatDay } from "@/lib/display";
import { renderWithProviders } from "@/test/harness";

function short(day: string): string {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

const properties: PropertyDef[] = [
  { key: "start", name: "Start", format: "date" },
  { key: "end", name: "End", format: "date" },
  {
    key: "room",
    name: "Room",
    format: "select",
    options: [
      { key: "study", name: "Study", color: "#cccccc" },
      { key: "kitchen", name: "Kitchen", color: "#dddddd" },
    ],
  },
];

const view: ViewDef = {
  key: "season",
  name: "Season",
  kind: "timeline",
  sorts: [],
  filter: { op: "and", conditions: [] },
  columns: [],
  date_property: "start",
  end_date_property: "end",
  group_by: "room",
};

function row(
  id: string,
  title: string,
  start?: string,
  end?: string,
  room?: string,
): ObjectSummary {
  return {
    id,
    type: "plant",
    title,
    rev: 1,
    updated_at: "2026-11-11T00:00:00Z",
    values: {
      ...(start ? { start: { value: start, label: start } } : {}),
      ...(end ? { end: { value: end, label: end } } : {}),
      ...(room ? { room: { value: room, label: room } } : {}),
    },
    missing_relations: [],
  };
}

function render(rows: ObjectSummary[], panel: ViewDef = view) {
  renderWithProviders(
    <TimelineView
      spaceId="s1"
      view={panel}
      rows={rows}
      properties={properties}
      canEdit
      onOpenSettings={() => undefined}
    />,
  );
}

describe("a timeline view", () => {
  it("draws a spanning bar and a single-day bar in lane order", () => {
    render([
      row("a", "Monstera", "2026-01-01", "2026-01-03", "study"),
      row("b", "Fern", "2026-01-02", undefined, "kitchen"),
      row("c", "Moss"),
    ]);

    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["Study", "Kitchen", "No value"]);
    expect(screen.getByRole("link", { name: /Monstera/ })).toHaveAttribute(
      "title",
      `Monstera · ${formatDay("2026-01-01")} – ${formatDay("2026-01-03")}`,
    );
    expect(screen.getByRole("link", { name: /Fern/ })).toHaveAttribute(
      "title",
      `Fern · ${formatDay("2026-01-02")}`,
    );
    expect(screen.getByText("1 record has no Start and is not drawn.")).toBeInTheDocument();
  });

  it("prints each bar's date range in the left column", () => {
    render([
      row("a", "Monstera", "2026-01-01", "2026-01-03", "study"),
      row("b", "Fern", "2026-01-02", undefined, "kitchen"),
    ]);

    expect(
      screen.getByText(`${short("2026-01-01")} – ${short("2026-01-03")}`),
    ).toBeInTheDocument();
    expect(screen.getByText(short("2026-01-02"))).toBeInTheDocument();
  });

  it("states the empty read without inventing a bar", () => {
    render([row("c", "Moss", undefined, undefined, "study")]);

    expect(
      screen.getByText(/No record in this view has a Start yet/),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open view settings" })).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
