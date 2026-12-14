import { describe, expect, it } from "vitest";

import {
  DEFAULT_NAV_ORDER,
  moveNavLink,
  navAvailability,
  navLinkActive,
  navOrderKey,
  readNavOrder,
  visibleNavOrder,
  writeNavOrder,
  type NavLink,
  type NavOrderStorage,
} from "@/lib/nav-order";

function memoryStorage(values: Record<string, string> = {}): NavOrderStorage & {
  values: Map<string, string>;
} {
  const store = new Map(Object.entries(values));
  return {
    values: store,
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
}

const key = navOrderKey("user-1", "space-1");

describe("navOrderKey", () => {
  it("scopes the order to the user and the space", () => {
    expect(key).toBe("thing:nav-order:user-1:space-1");
  });
});

describe("readNavOrder", () => {
  it("returns the shipped order when nothing is stored", () => {
    expect(readNavOrder(memoryStorage(), key)).toEqual(DEFAULT_NAV_ORDER);
  });

  it("returns the shipped order for malformed JSON", () => {
    expect(readNavOrder(memoryStorage({ [key]: "{" }), key)).toEqual(DEFAULT_NAV_ORDER);
    expect(readNavOrder(memoryStorage({ [key]: '"schedule"' }), key)).toEqual(DEFAULT_NAV_ORDER);
  });

  it("keeps known links, drops duplicates and places missing ones", () => {
    const storage = memoryStorage({
      [key]: JSON.stringify(["trash", "schedule", "trash", "nope", "members"]),
    });
    expect(readNavOrder(storage, key)).toEqual([
      "overview",
      "today",
      "calendar",
      "schema",
      "library",
      "trash",
      "settings",
      "schedule",
      "queries",
      "members",
    ]);
  });

  it("keeps a saved rail's shape when a link this build adds arrives", () => {
    const storage = memoryStorage({
      [key]: JSON.stringify(["schema", "library", "schedule", "members", "trash", "settings"]),
    });
    expect(readNavOrder(storage, key)).toEqual(DEFAULT_NAV_ORDER);
  });
});

describe("writeNavOrder", () => {
  it("round-trips an order and swallows a refused write", () => {
    const storage = memoryStorage();
    writeNavOrder(storage, key, ["members", "trash", "schedule", "schema", "settings"]);
    expect(readNavOrder(storage, key)).toEqual([
      "overview",
      "today",
      "calendar",
      "members",
      "trash",
      "schedule",
      "queries",
      "schema",
      "library",
      "settings",
    ]);

    expect(() =>
      writeNavOrder(
        {
          getItem: () => null,
          setItem: () => {
            throw new Error("quota");
          },
        },
        key,
        DEFAULT_NAV_ORDER,
      ),
    ).not.toThrow();
  });
});

const all: ReadonlySet<NavLink> = new Set(DEFAULT_NAV_ORDER);

describe("navAvailability", () => {
  it("always offers the utility pages and adds Today and Calendar only when dated", () => {
    const quiet = navAvailability({ dailyType: false, dated: false });
    expect([...quiet].sort()).toEqual(
      ["library", "members", "overview", "queries", "schema", "schedule", "settings", "trash"].sort(),
    );

    const dated = navAvailability({ dailyType: true, dated: true });
    expect(dated.has("today")).toBe(true);
    expect(dated.has("calendar")).toBe(true);
  });
});

describe("visibleNavOrder", () => {
  it("keeps the reader's order and drops links this space cannot show", () => {
    const available = new Set<NavLink>(["overview", "calendar", "schema", "schedule"]);
    expect(visibleNavOrder(DEFAULT_NAV_ORDER, available)).toEqual([
      "overview",
      "calendar",
      "schema",
      "schedule",
    ]);
  });
});

describe("moveNavLink", () => {
  it("moves a link up and down without mutating the input", () => {
    const order = [...DEFAULT_NAV_ORDER];
    expect(moveNavLink(order, all, "settings", -1)).toEqual([
      "overview",
      "today",
      "calendar",
      "schema",
      "library",
      "schedule",
      "queries",
      "members",
      "settings",
      "trash",
    ]);
    expect(moveNavLink(order, all, "overview", 1)).toEqual([
      "today",
      "overview",
      "calendar",
      "schema",
      "library",
      "schedule",
      "queries",
      "members",
      "trash",
      "settings",
    ]);
    expect(order).toEqual(DEFAULT_NAV_ORDER);
  });

  it("skips a hidden link and keeps its stored slot", () => {
    const available = new Set<NavLink>(["overview", "calendar", "schema"]);
    expect(moveNavLink(DEFAULT_NAV_ORDER, available, "calendar", -1)).toEqual([
      "calendar",
      "today",
      "overview",
      "schema",
      "library",
      "schedule",
      "queries",
      "members",
      "trash",
      "settings",
    ]);
  });

  it("does nothing at the ends or for an unknown link", () => {
    expect(moveNavLink(DEFAULT_NAV_ORDER, all, "overview", -1)).toEqual(DEFAULT_NAV_ORDER);
    expect(moveNavLink(DEFAULT_NAV_ORDER, all, "settings", 1)).toEqual(DEFAULT_NAV_ORDER);
    expect(moveNavLink(DEFAULT_NAV_ORDER, all, "members", 0)).toEqual(DEFAULT_NAV_ORDER);
  });
});

describe("navLinkActive", () => {
  const base = "/s/s1";

  it("keeps Today lit across the journal's days", () => {
    expect(navLinkActive("today", `${base}/daily`, `${base}/daily`, false)).toBe(true);
    expect(navLinkActive("today", `${base}/daily`, `${base}/daily/2026-11-05`, false)).toBe(true);
  });

  it("keeps Today lit on a written day, whose address is the record", () => {
    expect(navLinkActive("today", `${base}/daily`, `${base}/o/n1`, true)).toBe(true);
    expect(navLinkActive("today", `${base}/daily`, `${base}/o/n1`, false)).toBe(false);
  });

  it("keeps Queries lit on a saved query's page", () => {
    expect(navLinkActive("queries", `${base}/queries`, `${base}/queries`, false)).toBe(true);
    expect(navLinkActive("queries", `${base}/queries`, `${base}/queries/active`, false)).toBe(
      true,
    );
  });

  it("marks every other link by its own page", () => {
    expect(navLinkActive("calendar", `${base}/calendar`, `${base}/calendar`, false)).toBe(true);
    expect(navLinkActive("calendar", `${base}/calendar`, `${base}/calendar/2026-11`, false)).toBe(
      false,
    );
    expect(navLinkActive("overview", base, base, true)).toBe(true);
  });
});
