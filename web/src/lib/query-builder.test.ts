import { describe, expect, it } from "vitest";

import type { PropertyDef, TypeDef } from "@/api/types";
import { commonQueryColumns, queryFilterType } from "@/lib/query-builder";

const properties: PropertyDef[] = [
  { key: "room", name: "Room", format: "text" },
  { key: "status", name: "Status", format: "select" },
];

function typeDef(key: string, members: string[]): TypeDef {
  return {
    key,
    name: key,
    name_plural: key,
    description: "",
    schedule: false,
    properties: members.map((member) => ({
      key: member,
      required: false,
      featured: true,
    })),
    views: [],
    default_view: "table",
  };
}

describe("commonQueryColumns", () => {
  it("keeps only the filter columns every named type carries", () => {
    const columns = commonQueryColumns(
      [typeDef("plant", ["room", "status"]), typeDef("chore", ["room"])],
      properties,
    );
    expect(columns.map((column) => column.key)).toEqual(["title", "room"]);
  });

  it("offers no condition columns without a named type", () => {
    expect(commonQueryColumns([], properties)).toEqual([]);
  });
});

describe("queryFilterType", () => {
  it("carries the common members so the shared editor cannot name a foreign key", () => {
    const type = queryFilterType(
      [typeDef("plant", ["room", "status"]), typeDef("chore", ["room"])],
      properties,
    );
    expect(type?.properties.map((member) => member.key)).toEqual(["room"]);
    expect(type?.schedule).toBe(false);
  });
});
