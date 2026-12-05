import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ObjectSummary, PropertyDef, ViewDef } from "@/api/types";
import { BoardView } from "@/components/views/board-view";
import { renderWithProviders } from "@/test/harness";

const room: PropertyDef = {
  key: "room",
  name: "Room",
  format: "select",
  options: [{ key: "study", name: "Study", color: "#c8d96b" }],
};

const board: ViewDef = {
  key: "by_room",
  name: "By room",
  kind: "board",
  sorts: [],
  filter: { op: "and", conditions: [] },
  columns: ["title"],
  group_by: "room",
};

const row: ObjectSummary = {
  id: "o1",
  type: "plant",
  title: "Monstera",
  rev: 1,
  updated_at: "2026-11-01T12:00:00Z",
  values: { room: { value: "study", label: "Study" } },
  missing_relations: [],
};

function boardOf(view: ViewDef) {
  return (
    <BoardView
      spaceId="s1"
      view={view}
      rows={[row]}
      properties={[room]}
      canEdit={false}
      completing={false}
      pendingRows={new Set()}
      verb="Water"
      onOpenSettings={() => undefined}
      onComplete={() => undefined}
      onDuplicate={() => undefined}
      onTrash={() => undefined}
    />
  );
}

describe("board rule tones", () => {
  it("tints a card by the first matching rule", () => {
    const ruled: ViewDef = {
      ...board,
      rules: [
        {
          when: {
            op: "and",
            conditions: [{ property: "room", condition: "equal", value: "study" }],
          },
          tone: "danger",
        },
        { when: { op: "and", conditions: [] }, tone: "accent" },
      ],
    };
    const { container } = renderWithProviders(boardOf(ruled));

    const card = screen.getByText("Monstera").closest("a");
    expect(card).toHaveAttribute("data-tone", "danger");
    expect(card?.className).toContain("color-mix");
    expect(container.querySelector('[data-tone="accent"]')).toBeNull();
  });
});
