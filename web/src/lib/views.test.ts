import { describe, expect, it } from "vitest";

import type { ObjectSummary, PropertyDef, TypeDef, ViewDef } from "@/api/types";
import {
  addDays,
  addMonths,
  clampWidth,
  daysBetween,
  defaultWidth,
  effectiveQuery,
  groupByDate,
  groupRows,
  gridRange,
  isMonth,
  monthGrid,
  monthOf,
  movedViewSlot,
  moveViewColumnTo,
  pinnedColumns,
  queryIsDirty,
  recordsByDate,
  rowTone,
  selectedView,
  timelineSpan,
  treeRows,
  withColumn,
  withWidth,
  withoutColumn,
  withoutPage,
} from "@/lib/views";

const table: ViewDef = {
  key: "all",
  name: "All",
  kind: "table",
  sorts: [{ property: "title", direction: "asc", empty: "end" }],
  filter: { op: "and", conditions: [] },
  columns: ["title", "room", "due_date"],
  widths: { title: 280, room: 120 },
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

const type: TypeDef = {
  key: "plant",
  name: "Plant",
  name_plural: "Plants",
  description: "",
  schedule: false,
  properties: [{ key: "room", required: false, featured: false }],
  views: [table, board],
  default_view: "all",
};

const room: PropertyDef = {
  key: "room",
  name: "Room",
  format: "select",
  options: [
    { key: "kitchen", name: "Kitchen", color: "#c8d96b" },
    { key: "balcony", name: "Balcony", color: "#f08a72" },
  ],
};

function row(
  id: string,
  value: unknown,
  label = String(value ?? ""),
): ObjectSummary {
  return {
    id,
    type: "plant",
    title: id,
    rev: 1,
    updated_at: "2026-10-22T00:00:00Z",
    values: value === undefined ? {} : { room: { value, label } },
    missing_relations: [],
  };
}

describe("view selection", () => {
  it("uses the default view when the URL names none", () => {
    expect(selectedView(type)).toEqual({ view: table, unknown: false });
  });

  it("uses the named view and flags only a key that is gone", () => {
    expect(selectedView(type, "by_room")).toEqual({ view: board, unknown: false });
    expect(selectedView(type, "deleted")).toEqual({ view: table, unknown: true });
  });
});

describe("effective query", () => {
  it("falls back to the saved view", () => {
    expect(effectiveQuery(table, new URLSearchParams())).toEqual({
      filter: table.filter,
      sorts: table.sorts,
    });
  });

  it("lets the URL override a saved filter and sort", () => {
    const params = new URLSearchParams({
      filter: JSON.stringify({ op: "or", conditions: [] }),
      sorts: JSON.stringify([{ property: "room", direction: "desc" }]),
    });
    expect(effectiveQuery(table, params)).toEqual({
      filter: { op: "or", conditions: [] },
      sorts: [{ property: "room", direction: "desc", empty: "end" }],
    });
  });

  it("is dirty only when the query differs from the saved view", () => {
    expect(queryIsDirty(table, table.filter, table.sorts)).toBe(false);
    expect(
      queryIsDirty(table, table.filter, [{ property: "title", direction: "asc" }]),
    ).toBe(false);
    expect(
      queryIsDirty(table, table.filter, [{ property: "title", direction: "desc" }]),
    ).toBe(true);
    expect(
      queryIsDirty(
        table,
        { op: "and", conditions: [{ property: "room", condition: "is_empty" }] },
        table.sorts,
      ),
    ).toBe(true);
  });
});

describe("paging params", () => {
  it("drops the page while keeping every other parameter", () => {
    const params = new URLSearchParams({ view: "all", page: "3", q: "fern" });
    const next = withoutPage(params);
    expect(next.get("page")).toBeNull();
    expect(next.get("view")).toBe("all");
    expect(next.get("q")).toBe("fern");
    expect(params.get("page")).toBe("3");
  });
});

describe("table widths", () => {
  it("uses saved widths and renderer defaults", () => {
    expect(defaultWidth(table, "title")).toBe(280);
    expect(defaultWidth(table, "room")).toBe(120);
    expect(defaultWidth(board, "title")).toBe(240);
    expect(defaultWidth(board, "room")).toBe(140);
  });

  it("clamps widths to the allowed range", () => {
    expect(clampWidth(79)).toBe(80);
    expect(clampWidth(801)).toBe(800);
    expect(clampWidth(240.4)).toBe(240);
  });

  it("sets a width without losing the others", () => {
    expect(withWidth(table, "room", 500)).toEqual({
      columns: ["title", "room", "due_date"],
      widths: { title: 280, room: 500 },
    });
  });
});

describe("column layout", () => {
  it("keeps title first and prunes a hidden column's width", () => {
    expect(withoutColumn(table, "room")).toEqual({
      columns: ["title", "due_date"],
      widths: { title: 280 },
    });
    expect(withoutColumn(table, "title")).toEqual({
      columns: ["title", "room", "due_date"],
      widths: { title: 280, room: 120 },
    });
  });

  it("shows a column once and hides it again", () => {
    const hidden = withoutColumn(table, "room");
    expect(withColumn({ ...table, ...hidden }, "room", true)).toEqual({
      columns: ["title", "due_date", "room"],
      widths: { title: 280 },
    });
    expect(withColumn(table, "room", true).columns).toEqual([
      "title",
      "due_date",
      "room",
    ]);
    expect(withColumn(table, "room", false).columns).toEqual(["title", "due_date"]);
  });

  it("moves a column to an exact slot, clamped to the first movable one", () => {
    expect(moveViewColumnTo(table, "due_date", 1)).toEqual([
      "title",
      "due_date",
      "room",
    ]);
    expect(moveViewColumnTo(table, "room", 2)).toEqual([
      "title",
      "due_date",
      "room",
    ]);
    expect(moveViewColumnTo(table, "room", 0)).toEqual(table.columns);
    expect(moveViewColumnTo(table, "room", 9)).toEqual([
      "title",
      "due_date",
      "room",
    ]);
    expect(moveViewColumnTo(table, "title", 2)).toEqual(table.columns);
  });
});

describe("view order", () => {
  it("names the slot a view moves to, or nothing at an end", () => {
    const views = [{ key: "all" }, { key: "by_room" }, { key: "gallery" }];
    expect(movedViewSlot(views, "gallery", -1)).toBe(1);
    expect(movedViewSlot(views, "gallery", -2)).toBe(0);
    expect(movedViewSlot(views, "all", 1)).toBe(1);
    expect(movedViewSlot(views, "all", -1)).toBeNull();
    expect(movedViewSlot(views, "gallery", 1)).toBeNull();
    expect(movedViewSlot(views, "gallery", 5)).toBeNull();
    expect(movedViewSlot(views, "gone", 1)).toBeNull();
    expect(movedViewSlot([{ key: "only" }], "only", 1)).toBeNull();
    // The default owns slot 0, so every other view stops at 1.
    expect(movedViewSlot(views, "by_room", -1, 1)).toBeNull();
    expect(movedViewSlot(views, "gallery", -1, 1)).toBe(1);
    expect(movedViewSlot(views, "gallery", -2, 1)).toBeNull();
  });
});

describe("board grouping", () => {
  it("orders lanes by option, then unknown keys, then no value", () => {
    const lanes = groupRows(
      [
        row("a", "kitchen"),
        row("b", "garage", "Garage"),
        row("c", undefined),
        row("d", "balcony"),
        row("e", "attic", "Attic"),
      ],
      room,
    );
    expect(lanes.map((lane) => [lane.key, lane.label, lane.rows.length])).toEqual([
      ["kitchen", "Kitchen", 1],
      ["balcony", "Balcony", 1],
      ["attic", "Attic", 1],
      ["garage", "Garage", 1],
      ["", "No value", 1],
    ]);
    expect(lanes.at(-1)?.noValue).toBe(true);
  });

  it("keeps every option lane and omits no-value when every row has one", () => {
    const lanes = groupRows([row("a", "kitchen")], room);
    expect(lanes.map((lane) => [lane.key, lane.rows.length, lane.noValue])).toEqual([
      ["kitchen", 1, false],
      ["balcony", 0, false],
    ]);
  });
});

describe("pinned columns", () => {
  it("freezes the first saved property columns after the title", () => {
    const pinned: ViewDef = {
      ...table,
      pinned: 2,
      columns: ["title", "room", "status", "notes"],
    };
    expect(pinnedColumns(pinned, ["room", "status", "notes"])).toEqual([
      "room",
      "status",
    ]);
  });

  it("caps at three columns and never pins another view kind", () => {
    const pinned: ViewDef = {
      ...table,
      pinned: 9,
      columns: ["title", "a", "b", "c", "d"],
    };
    expect(pinnedColumns(pinned, ["a", "b", "c", "d"])).toEqual(["a", "b", "c"]);
    expect(pinnedColumns({ ...board, pinned: 2 }, ["room"])).toEqual([]);
  });

  it("pins nothing when the view's count is absent", () => {
    expect(pinnedColumns(table, ["room", "due_date"])).toEqual([]);
  });
});

describe("row tone", () => {
  const ruled: ViewDef = {
    ...table,
    rules: [
      {
        when: {
          op: "and",
          conditions: [{ property: "room", condition: "equal", value: "kitchen" }],
        },
        tone: "warning",
      },
      { when: { op: "and", conditions: [] }, tone: "danger" },
    ],
  };

  it("takes the first matching rule, even when a later one also matches", () => {
    expect(rowTone(ruled, row("a", "kitchen"), [room])).toBe("warning");
  });

  it("falls through to a later rule only when the earlier ones miss", () => {
    expect(rowTone(ruled, row("b", "balcony"), [room])).toBe("danger");
  });

  it("leaves a row untinted when no rule matches", () => {
    const strict: ViewDef = {
      ...table,
      rules: [
        {
          when: {
            op: "and",
            conditions: [{ property: "room", condition: "equal", value: "kitchen" }],
          },
          tone: "accent",
        },
      ],
    };
    expect(rowTone(strict, row("b", "balcony"), [room])).toBeNull();
  });
});

describe("tree order", () => {
  function linked(id: string, parent?: string | string[]): ObjectSummary {
    return {
      ...row(id, undefined),
      values:
        parent === undefined
          ? {}
          : { parent: { value: parent, label: "" } },
    };
  }

  it("draws a parent before its children and keeps every root in input order", () => {
    const rows = [
      linked("child", "root"),
      linked("root"),
      linked("orphan", "outside-the-read"),
      linked("cycle_a", "cycle_b"),
      linked("cycle_b", ["cycle_a"]),
      linked("cycle_child", "cycle_a"),
    ];
    const tree = treeRows(rows, "parent");
    expect(tree.map((node) => node.row.id)).toEqual([
      "root",
      "child",
      "orphan",
      "cycle_a",
      "cycle_child",
      "cycle_b",
    ]);
    expect(tree.map((node) => node.depth)).toEqual([0, 1, 0, 0, 1, 0]);
    expect(tree.map((node) => node.hasChildren)).toEqual([
      true,
      false,
      false,
      true,
      false,
      false,
    ]);
    expect(tree.find((node) => node.row.id === "child")?.parentId).toBe("root");
  });

  it("lifts a self-parent to a root and draws the row once", () => {
    const tree = treeRows([linked("self", "self")], "parent");
    expect(tree).toHaveLength(1);
    expect(tree[0]).toMatchObject({ depth: 0, parentId: null, hasChildren: false });
  });
});

describe("timeline spans", () => {
  function dated(id: string, start?: string, end?: string): ObjectSummary {
    return {
      ...row(id, undefined),
      values: {
        ...(start === undefined ? {} : { start: { value: start, label: start } }),
        ...(end === undefined ? {} : { end: { value: end, label: end } }),
      },
    };
  }

  it("covers the start day through the end day, inclusive", () => {
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(timelineSpan(dated("a", "2026-12-30", "2027-01-02"), "start", "end")).toEqual({
      start: "2026-12-30",
      end: "2027-01-02",
      days: 4,
    });
  });

  it("draws one day when the end is absent or earlier", () => {
    expect(timelineSpan(dated("a", "2027-01-02"), "start", "end")).toEqual({
      start: "2027-01-02",
      end: "2027-01-02",
      days: 1,
    });
    expect(timelineSpan(dated("a", "2027-01-02", "2027-01-01"), "start", "end")).toEqual({
      start: "2027-01-02",
      end: "2027-01-02",
      days: 1,
    });
  });

  it("leaves an undated or impossible day out", () => {
    expect(timelineSpan(dated("a"), "start", "end")).toBeNull();
    expect(timelineSpan(dated("a", "2026-02-31"), "start", "end")).toBeNull();
  });
});

describe("calendar dates", () => {
  it("groups generic items by their date, preserving input order", () => {
    const items = [
      { id: "a", day: "2026-10-22" },
      { id: "b", day: "2026-10-23" },
      { id: "c", day: "2026-10-22" },
      { id: "d", day: "" },
    ];
    const byDate = groupByDate(items, (item) => item.day);
    expect([...byDate.keys()]).toEqual(["2026-10-22", "2026-10-23"]);
    expect(byDate.get("2026-10-22")?.map((item) => item.id)).toEqual(["a", "c"]);
    expect(byDate.get("2026-10-23")?.map((item) => item.id)).toEqual(["b"]);
  });

  it("groups rows by their raw date and skips empty or malformed values", () => {
    const dated = (id: string, value: string) => ({
      ...row(id, undefined),
      values: { due_date: { value, label: value } },
    });
    const rows = [
      dated("a", "2026-10-22"),
      dated("b", "2026-10-22"),
      row("c", undefined),
      dated("d", "tomorrow"),
    ];
    const byDate = recordsByDate(rows, "due_date");
    expect([...byDate.keys()]).toEqual(["2026-10-22"]);
    expect(byDate.get("2026-10-22")?.map((item) => item.id)).toEqual(["a", "b"]);
  });

  it("builds a Monday-first grid that includes adjacent days", () => {
    const weeks = monthGrid(2026, 10);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.map((cell) => [cell.date, cell.inMonth])).toEqual([
      ["2026-09-28", false],
      ["2026-09-29", false],
      ["2026-09-30", false],
      ["2026-10-01", true],
      ["2026-10-02", true],
      ["2026-10-03", true],
      ["2026-10-04", true],
    ]);
    expect(weeks.at(-1)?.at(-1)).toEqual({ date: "2026-11-01", inMonth: false });
  });

  it("moves months in UTC across year boundaries", () => {
    expect(monthOf("2026-10-22")).toBe("2026-10");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-10", 2)).toBe("2026-12");
  });

  it("covers the whole painted grid in one inclusive range", () => {
    expect(gridRange("2026-10")).toEqual({ from: "2026-09-28", to: "2026-11-01" });
    expect(gridRange("2026-02")).toEqual({ from: "2026-01-26", to: "2026-03-01" });
    expect(gridRange("not a month")).toEqual({ from: "", to: "" });
  });

  it("accepts only a real YYYY-MM month", () => {
    expect(isMonth("2026-10")).toBe(true);
    expect(isMonth("2026-00")).toBe(false);
    expect(isMonth("2026-13")).toBe(false);
    expect(isMonth("2026-1")).toBe(false);
    expect(isMonth("2026-10-22")).toBe(false);
    expect(isMonth(" 2026-10")).toBe(false);
  });
});
