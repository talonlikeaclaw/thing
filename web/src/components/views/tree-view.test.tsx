import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ObjectSummary, PropertyDef, ViewDef } from "@/api/types";
import { TreeView } from "@/components/views/tree-view";
import { renderWithProviders } from "@/test/harness";

const properties: PropertyDef[] = [
  {
    key: "parent",
    name: "Parent",
    format: "relation",
    target_type: "plant",
  },
  {
    key: "room",
    name: "Room",
    format: "select",
    options: [{ key: "study", name: "Study", color: "#cccccc" }],
  },
];

const view: ViewDef = {
  key: "family",
  name: "Family",
  kind: "tree",
  sorts: [],
  filter: { op: "and", conditions: [] },
  columns: ["title", "room"],
  parent_property: "parent",
};

function row(id: string, title: string, parent?: string): ObjectSummary {
  return {
    id,
    type: "plant",
    title,
    rev: 1,
    updated_at: "2026-11-11T00:00:00Z",
    values: {
      room: { value: "study", label: "Study" },
      ...(parent ? { parent: { value: parent, label: title } } : {}),
    },
    missing_relations: [],
  };
}

function render(rows: ObjectSummary[], panel: ViewDef = view, canEdit = true) {
  renderWithProviders(
    <TreeView
      spaceId="s1"
      typeKey="plant"
      view={panel}
      rows={rows}
      properties={properties}
      canEdit={canEdit}
      onOpenSettings={() => undefined}
    />,
  );
}

function phoneWidth() {
  return vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: query === "(max-width: 639px)",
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

describe("a tree view", () => {
  it("nests children under their parent and lifts roots and cycles", () => {
    render([
      row("child", "Child", "root"),
      row("root", "Root"),
      row("orphan", "Orphan", "outside-the-read"),
      row("cycle-a", "Cycle A", "cycle-b"),
      row("cycle-b", "Cycle B", "cycle-a"),
    ]);

    expect(
      screen.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).toEqual([
      "/s/s1/o/root",
      "/s/s1/o/child",
      "/s/s1/o/orphan",
      "/s/s1/o/cycle-a",
      "/s/s1/o/cycle-b",
    ]);
    expect(screen.getByText("Root").closest("li")).toHaveAttribute("data-depth", "0");
    expect(screen.getByText("Child").closest("li")).toHaveAttribute("data-depth", "1");
    expect(screen.getByText("Orphan").closest("li")).toHaveAttribute("data-depth", "0");
    expect(screen.getByText("Cycle A").closest("li")).toHaveAttribute("data-depth", "0");
    expect(screen.getByText("Cycle B").closest("li")).toHaveAttribute("data-depth", "0");
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
  });

  it("folds and unfolds a branch without dropping its siblings", () => {
    render([row("root", "Root"), row("child", "Child", "root"), row("other", "Other")]);

    fireEvent.click(screen.getByRole("button", { name: "Collapse Root" }));
    expect(screen.queryByText("Child")).not.toBeInTheDocument();
    expect(screen.getByText("Other")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Expand Root" }));
    expect(screen.getByText("Child")).toBeInTheDocument();
  });

  it("shows the saved columns beside a wide row", () => {
    render([row("root", "Root")]);

    expect(screen.getByText("Room")).toBeInTheDocument();
    expect(screen.getByText("Study")).toBeInTheDocument();
  });

  it("keeps a phone row to its title and hierarchy", () => {
    phoneWidth();
    render([row("root", "Root"), row("child", "Child", "root")]);

    expect(screen.getByText("Root")).toBeInTheDocument();
    expect(screen.getByText("Child")).toBeInTheDocument();
    expect(screen.queryByText("Room")).not.toBeInTheDocument();
    expect(screen.queryByText("Study")).not.toBeInTheDocument();
  });

  it("applies the first matching rule's tone to the row", () => {
    render([row("root", "Root")], {
      ...view,
      rules: [
        {
          when: {
            op: "and",
            conditions: [{ property: "room", condition: "equal", value: "study" }],
          },
          tone: "danger",
        },
      ],
    });

    expect(screen.getByText("Root").closest("a")).toHaveAttribute("data-tone", "danger");
  });

  it("names an unusable parent relation and leaves the settings door", () => {
    render([row("root", "Root")], {
      ...view,
      parent_property: "gone",
    }, false);
    expect(screen.getByText(/no longer exists/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Open view settings" }),
    ).not.toBeInTheDocument();
  });
});
